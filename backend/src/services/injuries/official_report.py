"""Fetch the NBA's official pre-game injury reports from the league's public archive."""

import logging
import time
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pandas as pd
import requests

from services.injuries.report_archive import ReportArchive
from services.injuries.report_parser import parse_report

logger = logging.getLogger(__name__)

URL = "https://ak-static.cms.nba.com/referee/injury/Injury-Report_{stamp}.pdf"
ET = ZoneInfo("America/New_York")

# Filenames gained minutes ("_05_00PM") between 2025-12-20 and 12-25; the other is tried as a fallback.
MINUTE_FILENAMES_FROM = date(2025, 12, 21)

# The nightly predictions are written around 6am ET; 5pm comes after most teams have filed.
MORNING_REPORT_HOUR = 6
EVENING_REPORT_HOUR = 17
TIP_LEAD = timedelta(hours=1)

TIMEOUT_SECONDS = 30
MAX_RETRIES = 3
PAUSE_SECONDS = 0.2
# The archive is S3 behind a CDN, which answers 403 rather than 404 for a missing key.
MISSING_STATUSES = {403, 404}


class OfficialInjuryReportService:
    def __init__(self, session: requests.Session = None, archive: ReportArchive = None):
        self.session = session or requests.Session()
        self.archive = archive or ReportArchive()
        self.failed = []

    def reports_for_day(self, game_day: date) -> pd.DataFrame:
        """The morning and evening reports, plus the report an hour before each tip slot."""
        reports = {}
        for hour in (MORNING_REPORT_HOUR, EVENING_REPORT_HOUR):
            at = datetime(game_day.year, game_day.month, game_day.day, hour, tzinfo=ET)
            reports[at] = self.report_at(at)

        for at in self._pre_tip_report_times(game_day, reports.values()):
            if at not in reports:
                reports[at] = self.report_at(at)

        frames = [df.assign(report_at=at) for at, df in reports.items() if df is not None and not df.empty]
        return pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()

    def report_at(self, at: datetime) -> pd.DataFrame:
        """One published report, or None if none was published at that time."""
        for url in self._urls(at):
            content = self._archived_or_download(url)
            if content is None:
                continue
            try:
                return parse_report(content)
            except Exception:
                logger.exception(f"Could not parse injury report {url}")
                self.failed.append(url)
                return None
        return None

    @staticmethod
    def _pre_tip_report_times(game_day: date, reports) -> set:
        tips = set()
        for df in reports:
            if df is None or df.empty:
                continue
            todays = df[(df["game_date"] == game_day) & df["game_time_et"].notna()]
            tips.update(todays["game_time_et"])

        times = set()
        for tip in tips:
            hour, minute = (int(part) for part in tip.split(":"))
            before = datetime(game_day.year, game_day.month, game_day.day, hour, minute, tzinfo=ET) - TIP_LEAD
            times.add(before.replace(minute=0))
        return times

    @staticmethod
    def _urls(at: datetime) -> list:
        hours_only = URL.format(stamp=at.strftime("%Y-%m-%d_%I%p"))
        with_minutes = URL.format(stamp=at.strftime("%Y-%m-%d_%I_%M%p"))
        if at.date() >= MINUTE_FILENAMES_FROM:
            return [with_minutes, hours_only]
        return [hours_only, with_minutes]

    def _archived_or_download(self, url: str) -> bytes:
        """Archived before parsing, so a report that fails to parse is still kept."""
        file_name = url.rsplit("/", 1)[-1]
        content = self.archive.read(file_name)
        if content is not None:
            return content

        content = self._download(url)
        if content is not None:
            self.archive.write(file_name, content)
        return content

    def _download(self, url: str) -> bytes:
        for attempt in range(1, MAX_RETRIES + 1):
            time.sleep(PAUSE_SECONDS)
            try:
                response = self.session.get(url, timeout=TIMEOUT_SECONDS)
                if response.status_code in MISSING_STATUSES:
                    return None
                response.raise_for_status()
                return response.content
            except requests.RequestException as e:
                logger.warning(f"Injury report attempt {attempt}/{MAX_RETRIES} failed for {url}: {e}")
                if attempt < MAX_RETRIES:
                    time.sleep(2 ** attempt)

        # Kept rather than raised: one bad hour should not sink a season-long backfill.
        self.failed.append(url)
        return None
