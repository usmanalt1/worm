from datetime import datetime
from enum import IntEnum

from pydantic import BaseModel


class GameStatus(IntEnum):
    SCHEDULED = 1
    LIVE = 2
    FINAL = 3


class LiveGame(BaseModel):
    game_id: str
    game_date: str
    status: GameStatus
    status_text: str
    tip_at: datetime | None
    home_team: str
    away_team: str
    home_pts: int
    away_pts: int

    @property
    def is_final(self) -> bool:
        return self.status == GameStatus.FINAL
