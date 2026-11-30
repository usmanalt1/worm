import logging
from datetime import date, timedelta

import pandas as pd

from services.data_collection.collectors.base import Collector
from services.data_collection.constants import Constants
from services.data_collection.request import Grain, WorkItem
from services.injuries.official_report import OfficialInjuryReportService
from services.injuries.service import InjuryFeedService

logger = logging.getLogger(__name__)

# Same October boundary as season_year_for, so no day is collected under two seasons.
SEASON_START_MONTH = 10


class PlayerInjuries(Collector):
    """Today's injury snapshot, keyed by the date it was taken."""

    name = "player_injuries"
    table = Constants.PLAYER_INJURIES
    grain = Grain.SNAPSHOT
    backfillable = False

    def fetch(self, item: WorkItem, deps: dict) -> pd.DataFrame:
        # Third-party and additive, so a failure returns nothing rather than raising: the
        # night's predictions must not depend on an outside feed being up.
        try:
            df = InjuryFeedService().fetch_nba()
        except Exception:
            logger.exception("Injury feed unavailable; continuing without today's snapshot")
            return pd.DataFrame()

        if df is None or df.empty:
            logger.warning("Injury feed returned no rows")
            return pd.DataFrame()

        df["collected_date"] = item.as_of
        return df


class OfficialInjuryReports(Collector):
    """The league's own pre-game injury reports, several per game day, kept as published."""

    name = "official_injury_reports"
    table = Constants.OFFICIAL_INJURY_REPORTS
    grain = Grain.PER_GAME
    dedupe_on = ("report_at", "game_date", "matchup", "team_name", "player_name")

    def fetch(self, item: WorkItem, deps: dict) -> pd.DataFrame:
        service = OfficialInjuryReportService()
        frames = []
        for game_day in season_days(item.season_year, until=item.as_of or date.today(), since=item.since):
            df = service.reports_for_day(game_day)
            if not df.empty:
                frames.append(df)
            if game_day.day == 1:
                logger.info(f"Injury reports: reached {game_day}, {sum(len(f) for f in frames)} rows so far")

        if service.failed:
            logger.warning(
                f"{len(service.failed)} injury report(s) could not be fetched or parsed for "
                f"{item.season_year}; re-run the season to fill them: {service.failed[:5]}"
            )
        return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()


def season_days(season_year: str, until: date, since: date = None) -> list:
    start_year = int(season_year[:4])
    first = max(date(start_year, SEASON_START_MONTH, 1), since or date.min)
    last = min(date(start_year + 1, SEASON_START_MONTH, 1) - timedelta(days=1), until)
    return [first + timedelta(days=offset) for offset in range((last - first).days + 1)]
