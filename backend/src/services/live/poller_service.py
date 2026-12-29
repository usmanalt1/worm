import logging
import time
from datetime import datetime, timedelta, timezone

from redis.exceptions import LockError, LockNotOwnedError

from services.live.live_scores import save_games
from services.live.models import GameStatus, LiveGame
from services.live.scoreboard import fetch_games
from services.redis.redis_client import RedisClient
from services.redis.redis_key_constants import LIVE_POLLER_LOCK

logger = logging.getLogger(__name__)

# Longer than the hourly trigger gap, so a late trigger cannot miss a tip-off.
START_BEFORE_TIP = timedelta(minutes=65)
# A postponed game can stay "scheduled" all night; stop waiting for it.
MAX_TIP_DELAY = timedelta(hours=3)
# Well past any real game, so one the feed never marks final cannot hold the poller open.
MAX_GAME_LENGTH = timedelta(hours=6)
# Covers a noon to 1am slate. Backstop only: the poller normally stops when the games do.
MAX_RUN_SECONDS = 14 * 60 * 60

LIVE_INTERVAL_SECONDS = 15
IDLE_INTERVAL_SECONDS = 60
MAX_CONSECUTIVE_FAILURES = 20

# Must outlast one idle sleep plus a slow request, or a second poller could start.
LOCK_TTL_SECONDS = 180


def needs_polling(game: LiveGame, now: datetime) -> bool:
    if game.status == GameStatus.FINAL:
        return False
    if game.tip_at is None:
        return game.status == GameStatus.LIVE
    if game.status == GameStatus.LIVE:
        return now < game.tip_at + MAX_GAME_LENGTH
    return now - MAX_TIP_DELAY < game.tip_at <= now + START_BEFORE_TIP


class PollerService:
    def __init__(self, cache: RedisClient | None = None):
        self.cache = cache or RedisClient()

    def run(self) -> None:
        """Poll until no game is live or about to tip off. Exits at once if another poller is running."""
        lock = self.cache.lock(LIVE_POLLER_LOCK, timeout=LOCK_TTL_SECONDS)
        if not lock.acquire(blocking=False):
            logger.info("Another poller is running; exiting")
            return
        try:
            self._poll(lock)
        finally:
            try:
                lock.release()
            except LockError:
                logger.warning("Poller lock had already expired")

    def _poll(self, lock) -> None:
        failures = 0
        deadline = time.monotonic() + MAX_RUN_SECONDS
        while time.monotonic() < deadline:
            try:
                lock.extend(LOCK_TTL_SECONDS, replace_ttl=True)
                games = fetch_games()
                save_games(self.cache, games)
            except LockNotOwnedError:
                logger.warning("Lost the poller lock; exiting")
                return
            except Exception:
                failures += 1
                logger.exception("Live score poll failed (%s in a row)", failures)
                if failures >= MAX_CONSECUTIVE_FAILURES:
                    raise
                time.sleep(LIVE_INTERVAL_SECONDS)
                continue

            failures = 0
            now = datetime.now(timezone.utc)
            active = [game for game in games if needs_polling(game, now)]
            if not active:
                logger.info("No game live or about to tip off; exiting")
                return

            live = sum(game.status == GameStatus.LIVE for game in active)
            logger.info("Stored %s games, %s live", len(games), live)
            time.sleep(LIVE_INTERVAL_SECONDS if live else IDLE_INTERVAL_SECONDS)

        logger.error("Still polling after %s hours; exiting", MAX_RUN_SECONDS // 3600)
