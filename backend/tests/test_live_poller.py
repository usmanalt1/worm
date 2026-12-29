import itertools
from datetime import datetime, timedelta, timezone

import pytest
from redis.exceptions import LockNotOwnedError

from services.live import live_scores, poller_service
from services.live.live_scores import Snapshot, read_started_games, save_games
from services.live.models import GameStatus
from services.live.poller_service import PollerService, needs_polling
from services.live.scoreboard import parse_games

SCHEDULED, LIVE, FINAL = GameStatus
NOW = datetime.now(timezone.utc)


def _raw(status, tip_at=NOW, **overrides):
    return {
        "gameId": "0022600466", "gameStatus": int(status), "gameStatusText": "Q3 5:21 ",
        "gameTimeUTC": tip_at.isoformat(), "gameEt": "2026-12-29T19:00:00Z",
        "homeTeam": {"teamTricode": "BOS", "score": 80}, "awayTeam": {"teamTricode": "CLE", "score": 78},
        **overrides,
    }


def _game(status, tip_at=NOW):
    return parse_games([_raw(status, tip_at)])[0]


class FakeLock:
    def __init__(self, free=True, owned=True):
        self.free, self.owned, self.released = free, owned, False

    def acquire(self, blocking):
        return self.free

    def extend(self, ttl, replace_ttl):
        if not self.owned:
            raise LockNotOwnedError("lost")

    def release(self):
        self.released = True


class FakeCache:
    def __init__(self, lock=None):
        self.held, self.saved = lock or FakeLock(), []

    def lock(self, name, timeout):
        return self.held

    def set_text(self, key, value, ex=None):
        self.saved.append(value)

    def get_text(self, key):
        return self.saved[-1] if self.saved else None


@pytest.fixture
def clock(monkeypatch):
    """Sleeping advances the clock instead of waiting."""
    class Clock:
        now, sleeps = 0, []

        def monotonic(self):
            return self.now

        def sleep(self, seconds):
            self.now += seconds
            self.sleeps.append(seconds)

    fake = Clock()
    fake.sleeps = []
    monkeypatch.setattr(poller_service, "time", fake)
    return fake


@pytest.fixture
def run_poller(monkeypatch, clock):
    def run(responses, lock=None):
        feed = iter(responses)

        def fetch():
            response = next(feed)
            if isinstance(response, Exception):
                raise response
            return parse_games(response)

        monkeypatch.setattr(poller_service, "fetch_games", fetch)
        cache = FakeCache(lock)
        PollerService(cache=cache).run()
        return cache
    return run


@pytest.mark.parametrize("status, tip_in, expected", [
    (LIVE, timedelta(hours=-5), True),
    (LIVE, timedelta(hours=-7), False),
    (FINAL, timedelta(0), False),
    (SCHEDULED, timedelta(minutes=60), True),
    (SCHEDULED, timedelta(minutes=66), False),
    (SCHEDULED, timedelta(minutes=-20), True),
    (SCHEDULED, timedelta(hours=-4), False),
])
def test_needs_polling(status, tip_in, expected):
    assert needs_polling(_game(status, NOW + tip_in), NOW) is expected


@pytest.mark.parametrize("tip", ["", "TBD", None])
def test_unknown_tip_time_keeps_the_game(tip):
    scheduled, live = parse_games([_raw(SCHEDULED, gameTimeUTC=tip), _raw(LIVE, gameTimeUTC=tip)])
    assert scheduled.tip_at is None
    assert not needs_polling(scheduled, NOW)
    assert needs_polling(live, NOW)


def test_tip_time_without_a_zone_is_utc():
    [game] = parse_games([_raw(SCHEDULED, gameTimeUTC="2026-12-30T00:00:00")])
    assert game.tip_at == datetime(2026, 12, 30, tzinfo=timezone.utc)


@pytest.mark.parametrize("broken", [{"homeTeam": None}, {"gameStatus": 9}, {"gameEt": None}])
def test_unreadable_game_is_skipped(broken):
    assert len(parse_games([_raw(LIVE, **broken), _raw(LIVE)])) == 1


def test_raises_when_no_game_is_readable():
    with pytest.raises(ValueError):
        parse_games([_raw(LIVE, homeTeam=None)])
    assert parse_games([]) == []


def test_polls_from_pregame_to_final(run_poller, clock):
    cache = run_poller([[_raw(SCHEDULED, NOW + timedelta(minutes=30))], [_raw(LIVE)], [_raw(FINAL)]])
    assert clock.sleeps == [poller_service.IDLE_INTERVAL_SECONDS, poller_service.LIVE_INTERVAL_SECONDS]
    saved = [Snapshot.model_validate_json(text).games[0].status for text in cache.saved]
    assert saved == [SCHEDULED, LIVE, FINAL]
    assert cache.held.released


@pytest.mark.parametrize("lock", [FakeLock(free=False), FakeLock(owned=False)])
def test_exits_without_the_lock(run_poller, lock):
    assert run_poller([], lock).saved == []


def test_survives_a_failed_poll(run_poller):
    assert len(run_poller([[_raw(LIVE)], ConnectionError("blip"), [_raw(FINAL)]]).saved) == 2


def test_gives_up_after_repeated_failures(run_poller):
    lock = FakeLock()
    with pytest.raises(ConnectionError):
        run_poller([ConnectionError("down")] * poller_service.MAX_CONSECUTIVE_FAILURES, lock)
    assert lock.released


def test_stops_at_the_time_limit(run_poller, clock):
    cache = run_poller(itertools.repeat([_raw(LIVE)]))
    assert clock.now == poller_service.MAX_RUN_SECONDS
    assert cache.held.released


def test_stale_scores_keep_only_finals(monkeypatch):
    cache = FakeCache()
    assert read_started_games(cache) == []
    save_games(cache, [_game(status) for status in GameStatus])
    assert [game.is_final for game in read_started_games(cache)] == [False, True]
    monkeypatch.setattr(live_scores, "STALE_AFTER", timedelta(seconds=-1))
    assert [game.is_final for game in read_started_games(cache)] == [True]
