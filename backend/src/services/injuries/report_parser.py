"""Read the NBA's official injury report PDF into one row per listed player."""

import io
import re
from dataclasses import dataclass
from datetime import datetime

import pandas as pd
import pdfplumber

STATUSES = {"Out", "Doubtful", "Questionable", "Probable", "Available"}
NOT_SUBMITTED = "Not Yet Submitted"

COLUMNS = ("GameDate", "GameTime", "Matchup", "Team", "PlayerName", "CurrentStatus", "Reason")
# 2018-19 reports print two more columns; they only matter as column boundaries.
EXTRA_COLUMNS = ("Category", "PreviousStatus")
REQUIRED_COLUMNS = {"Team", "PlayerName", "CurrentStatus"}

# Words are assigned to the column whose header starts at or left of them, within this.
COLUMN_SLACK = 2
X_TOLERANCE = 1.5

OUTPUT_COLUMNS = [
    "game_date", "game_time_et", "matchup", "team_name", "player_name", "status", "reason",
]

# Names in dim_teams spelling, keyed on the tricodes the Matchup column uses.
TEAMS = {
    "ATL": "Atlanta Hawks", "BOS": "Boston Celtics", "BKN": "Brooklyn Nets",
    "CHA": "Charlotte Hornets", "CHI": "Chicago Bulls", "CLE": "Cleveland Cavaliers",
    "DAL": "Dallas Mavericks", "DEN": "Denver Nuggets", "DET": "Detroit Pistons",
    "GSW": "Golden State Warriors", "HOU": "Houston Rockets", "IND": "Indiana Pacers",
    "LAC": "Los Angeles Clippers", "LAL": "Los Angeles Lakers", "MEM": "Memphis Grizzlies",
    "MIA": "Miami Heat", "MIL": "Milwaukee Bucks", "MIN": "Minnesota Timberwolves",
    "NOP": "New Orleans Pelicans", "NYK": "New York Knicks", "OKC": "Oklahoma City Thunder",
    "ORL": "Orlando Magic", "PHI": "Philadelphia 76ers", "PHX": "Phoenix Suns",
    "POR": "Portland Trail Blazers", "SAC": "Sacramento Kings", "SAS": "San Antonio Spurs",
    "TOR": "Toronto Raptors", "UTA": "Utah Jazz", "WAS": "Washington Wizards",
}
# How the report prints a team when it differs from dim_teams.
TEAM_ALIASES = {"LAC": ("LA Clippers",)}


def _squash(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", text.lower())


TEAM_KEYS = {
    code: {_squash(name)} | {_squash(alias) for alias in TEAM_ALIASES.get(code, ())}
    for code, name in TEAMS.items()
}


def parse_report(pdf_bytes: bytes) -> pd.DataFrame:
    rows, carry, bounds = [], _Carry(), None
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            words = page.extract_words(keep_blank_chars=True, x_tolerance=X_TOLERANCE)
            # Since 2023-24 the header is printed on page 1 only.
            bounds = _column_bounds(words) or bounds
            if bounds is None:
                continue
            for cells in _lines(words, bounds):
                row = carry.read(cells)
                if row:
                    rows.append(row)

    return pd.DataFrame(rows, columns=OUTPUT_COLUMNS)


def _column_bounds(words: list) -> list:
    """[(x0, column)] from the header line, or None on a page without one."""
    header_top = next((round(w["top"]) for w in words if _squash(w["text"]) == "matchup"), None)
    if header_top is None:
        return None

    # Newer layouts split "Player Name" into two words, so rebuild labels left to right.
    labels = {_squash(label): label for label in COLUMNS + EXTRA_COLUMNS}
    header_words = sorted(
        (w for w in words if abs(round(w["top"]) - header_top) <= COLUMN_SLACK),
        key=lambda w: w["x0"],
    )
    found, pending, start = {}, "", None
    for word in header_words:
        start = word["x0"] if not pending else start
        pending += _squash(word["text"])
        if pending in labels:
            found[labels[pending]], pending = start, ""

    if not REQUIRED_COLUMNS <= set(found):
        return None
    return sorted((x0, column) for column, x0 in found.items())


def _lines(words: list, bounds: list):
    """Each printed line as {column: text}, skipping headers, page titles and footers."""
    by_top = {}
    for word in words:
        by_top.setdefault(round(word["top"]), []).append(word)

    for top in sorted(by_top):
        cells = {}
        for word in sorted(by_top[top], key=lambda w: w["x0"]):
            columns = [column for x0, column in bounds if word["x0"] >= x0 - COLUMN_SLACK]
            if columns:
                cells.setdefault(columns[-1], []).append(word["text"])
        cells = {column: " ".join(parts).strip() for column, parts in cells.items()}

        if any(_squash(text).startswith(("injuryreport", "page")) for text in cells.values()):
            continue
        if _squash(cells.get("Matchup", "")) == "matchup":
            continue
        yield cells


@dataclass
class _Carry:
    """Date, time, matchup and team are printed once per block, so they carry down."""

    game_date: str = None
    game_time_et: str = None
    matchup: str = None
    team_name: str = None
    team_fragment: str = ""

    def read(self, cells: dict) -> dict:
        self._carry_game(cells)
        self._carry_team(cells.get("Team", ""))

        line = _squash(" ".join(cells.values()))
        if "notyetsubmitted" in line:
            return self._row(player_name="", status=NOT_SUBMITTED, reason=None)

        status = cells.get("CurrentStatus", "")
        if status not in STATUSES or not cells.get("PlayerName"):
            return None
        # Reason text wraps above and below its row in newer layouts; only this line's part is kept.
        return self._row(player_name=cells["PlayerName"], status=status, reason=cells.get("Reason"))

    def _carry_game(self, cells: dict) -> None:
        date_text = re.search(r"\d{2}/\d{2}/\d{4}", cells.get("GameDate", ""))
        if date_text:
            self.game_date = datetime.strptime(date_text.group(), "%m/%d/%Y").date()

        time_text = re.match(r"(\d{1,2}):(\d{2})\s*\(ET\)", cells.get("GameTime", ""))
        if time_text:
            self.game_time_et = _to_24_hour(int(time_text.group(1)), int(time_text.group(2)))

        matchup = re.search(r"[A-Z]{3}@[A-Z]{3}", cells.get("Matchup", ""))
        if matchup and matchup.group() != self.matchup:
            self.matchup, self.team_name, self.team_fragment = matchup.group(), None, ""

    def _carry_team(self, text: str) -> None:
        """Resolve against the matchup's two teams, so a name wrapped over two lines
        ("Minnesota" / "Timberwolves") is already the right team on its first line."""
        if not text or not self.matchup:
            return
        joined = self.team_fragment + _squash(text)
        fragment = joined if self._teams_starting(joined) else _squash(text)
        teams = self._teams_starting(fragment)
        self.team_fragment = fragment
        self.team_name = TEAMS[teams[0]] if len(teams) == 1 else None

    def _teams_starting(self, prefix: str) -> list:
        return [
            code for code in self.matchup.split("@")
            if code in TEAM_KEYS and any(key.startswith(prefix) for key in TEAM_KEYS[code])
        ]

    def _row(self, player_name: str, status: str, reason) -> dict:
        if not (self.game_date and self.matchup and self.team_name):
            return None
        return {
            "game_date": self.game_date,
            "game_time_et": self.game_time_et,
            "matchup": self.matchup,
            "team_name": self.team_name,
            "player_name": player_name,
            "status": status,
            "reason": reason or None,
        }


def _to_24_hour(hour: int, minute: int) -> str:
    # Tip times are all afternoon or evening ET, so the 12-hour clock is always PM.
    return f"{hour % 12 + 12:02d}:{minute:02d}"
