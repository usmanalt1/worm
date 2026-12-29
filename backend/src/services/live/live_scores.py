from datetime import datetime, timedelta, timezone

from pydantic import BaseModel

from services.live.models import GameStatus, LiveGame
from services.redis.redis_client import RedisClient
from services.redis.redis_key_constants import LIVE_SCORES

# Keeps finals up until the nightly pipeline loads them.
SCORES_TTL_SECONDS = 18 * 60 * 60
# Past this the poller has died, and a frozen score is worse than none.
STALE_AFTER = timedelta(minutes=5)


class Snapshot(BaseModel):
    updated_at: datetime
    games: list[LiveGame]


def save_games(cache: RedisClient, games: list[LiveGame]) -> None:
    snapshot = Snapshot(updated_at=datetime.now(timezone.utc), games=games)
    cache.set_text(LIVE_SCORES, snapshot.model_dump_json(), ex=SCORES_TTL_SECONDS)


def read_started_games(cache: RedisClient) -> list[LiveGame]:
    """Live and finished games, or only finished ones once the snapshot is stale."""
    raw = cache.get_text(LIVE_SCORES)
    if raw is None:
        return []
    snapshot = Snapshot.model_validate_json(raw)
    is_stale = datetime.now(timezone.utc) - snapshot.updated_at > STALE_AFTER
    shown = {GameStatus.FINAL} if is_stale else {GameStatus.LIVE, GameStatus.FINAL}
    return [game for game in snapshot.games if game.status in shown]
