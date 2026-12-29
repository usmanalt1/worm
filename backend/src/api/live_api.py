import logging

from ninja import Router, Schema
from ninja_jwt.authentication import AsyncJWTAuth

from services.db.async_db import db_thread
from services.live.live_scores import read_started_games
from services.redis.redis_client import RedisClient

logger = logging.getLogger(__name__)

router = Router(auth=AsyncJWTAuth(), tags=["live"])


class LiveScore(Schema):
    game_id: str
    game_date: str
    is_final: bool
    status_text: str
    home_team: str
    away_team: str
    home_pts: int
    away_pts: int


@router.get("/scores", response=list[LiveScore])
async def live_scores(request):
    """Games in progress or finished on the latest scoreboard. Empty when nothing has been polled."""
    def sync_get():
        try:
            return read_started_games(RedisClient())
        except Exception:
            logger.exception("live scores cache read failed")
            return []

    return await db_thread(sync_get)
