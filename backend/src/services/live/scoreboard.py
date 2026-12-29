import logging
from datetime import datetime, timezone

from nba_api.live.nba.endpoints.scoreboard import ScoreBoard

from services.live.models import LiveGame

logger = logging.getLogger(__name__)

REQUEST_TIMEOUT_SECONDS = 10


def fetch_games() -> list[LiveGame]:
    payload = ScoreBoard(timeout=REQUEST_TIMEOUT_SECONDS).get_dict()
    return parse_games(payload["scoreboard"]["games"])


def parse_games(raw_games: list[dict]) -> list[LiveGame]:
    """Skip games that cannot be read, but raise if none can: the feed itself has changed."""
    games = []
    for raw in raw_games:
        try:
            games.append(_parse_game(raw))
        except (KeyError, TypeError, ValueError, AttributeError):
            logger.exception("Skipping unreadable game")
    if raw_games and not games:
        raise ValueError(f"None of the {len(raw_games)} games on the scoreboard could be read")
    return games


def _parse_game(raw: dict) -> LiveGame:
    home, away = raw["homeTeam"], raw["awayTeam"]
    return LiveGame(
        game_id=raw["gameId"],
        game_date=raw["gameEt"][:10],
        status=raw["gameStatus"],
        status_text=raw["gameStatusText"].strip(),
        tip_at=_parse_tip(raw.get("gameTimeUTC")),
        home_team=home["teamTricode"],
        away_team=away["teamTricode"],
        home_pts=home["score"],
        away_pts=away["score"],
    )


def _parse_tip(value: str | None) -> datetime | None:
    """None when the time is missing or unannounced, so the game's score still shows."""
    try:
        tip_at = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        return None
    return tip_at if tip_at.tzinfo else tip_at.replace(tzinfo=timezone.utc)
