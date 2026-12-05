from typing import NamedTuple

GROUP_STRENGTH = "Team strength"
GROUP_ROSTER = "Roster & availability"
GROUP_FORM = "Season form"
GROUP_STARS = "Star power"
GROUP_REST = "Rest & schedule"
GROUP_TRAVEL = "Travel"
GROUP_SERIES = "Series & playoff history"
GROUP_OTHER = "Other"

KIND_PCT = "pct"
KIND_NUMBER = "number"


class FeatureInfo(NamedTuple):
    group: str
    label: str
    kind: str


FEATURES = {
    "diff_team_elo": FeatureInfo(GROUP_STRENGTH, "Elo rating", KIND_NUMBER),
    "diff_adj_margin": FeatureInfo(GROUP_STRENGTH, "Adjusted margin, last 10", KIND_NUMBER),
    "diff_roster_value": FeatureInfo(GROUP_ROSTER, "Roster value", KIND_NUMBER),
    "diff_missing_value": FeatureInfo(GROUP_ROSTER, "Value missing on injury report", KIND_NUMBER),
    "diff_pre_win_pct": FeatureInfo(GROUP_FORM, "Win %", KIND_PCT),
    "diff_pre_plus_minus": FeatureInfo(GROUP_FORM, "Plus-minus per game", KIND_NUMBER),
    "diff_pre_pts": FeatureInfo(GROUP_FORM, "Points per game", KIND_NUMBER),
    "diff_pre_fg_pct": FeatureInfo(GROUP_FORM, "Field goal %", KIND_PCT),
    "diff_pre_fg3_pct": FeatureInfo(GROUP_FORM, "Three-point %", KIND_PCT),
    "diff_pre_ft_pct": FeatureInfo(GROUP_FORM, "Free throw %", KIND_PCT),
    "diff_pre_reb": FeatureInfo(GROUP_FORM, "Rebounds", KIND_NUMBER),
    "diff_pre_oreb": FeatureInfo(GROUP_FORM, "Offensive rebounds", KIND_NUMBER),
    "diff_pre_dreb": FeatureInfo(GROUP_FORM, "Defensive rebounds", KIND_NUMBER),
    "diff_pre_ast": FeatureInfo(GROUP_FORM, "Assists", KIND_NUMBER),
    "diff_pre_stl": FeatureInfo(GROUP_FORM, "Steals", KIND_NUMBER),
    "diff_pre_blk": FeatureInfo(GROUP_FORM, "Blocks", KIND_NUMBER),
    "diff_pre_tov": FeatureInfo(GROUP_FORM, "Turnovers", KIND_NUMBER),
    "diff_top5": FeatureInfo(GROUP_STARS, "Top-5 scorers", KIND_NUMBER),
    "diff_top10": FeatureInfo(GROUP_STARS, "Top-10 scorers", KIND_NUMBER),
    "diff_top20": FeatureInfo(GROUP_STARS, "Top-20 scorers", KIND_NUMBER),
    "diff_days_rest": FeatureInfo(GROUP_REST, "Days rest", KIND_NUMBER),
    "diff_b2b": FeatureInfo(GROUP_REST, "Back-to-back", KIND_NUMBER),
    "diff_games_prev_7d": FeatureInfo(GROUP_REST, "Games in last 7 days", KIND_NUMBER),
    "diff_travel_km": FeatureInfo(GROUP_TRAVEL, "Km travelled", KIND_NUMBER),
    "diff_tz_delta": FeatureInfo(GROUP_TRAVEL, "Time zones crossed", KIND_NUMBER),
    "diff_altitude_gain": FeatureInfo(GROUP_TRAVEL, "Altitude gained (m)", KIND_NUMBER),
    "diff_road_trip_game": FeatureInfo(GROUP_TRAVEL, "Road trip game", KIND_NUMBER),
    "diff_series_wins_so_far": FeatureInfo(GROUP_SERIES, "Series wins so far", KIND_NUMBER),
    "diff_playoff_history_win_pct": FeatureInfo(GROUP_SERIES, "Playoff history win %", KIND_PCT),
    "diff_has_playoff_history": FeatureInfo(GROUP_SERIES, "Has playoff history", KIND_NUMBER),
    "round": FeatureInfo(GROUP_SERIES, "Playoff round", KIND_NUMBER),
    "game_in_series": FeatureInfo(GROUP_SERIES, "Game in series", KIND_NUMBER),
}


def describe(feature: str) -> FeatureInfo:
    return FEATURES.get(feature, FeatureInfo(GROUP_OTHER, feature, KIND_NUMBER))


def uncatalogued(columns) -> list[str]:
    """Feature columns with no FEATURES entry, which would show under GROUP_OTHER."""
    return [column for column in columns if column not in FEATURES]
