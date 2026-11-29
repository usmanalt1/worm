from services.data_collection.collectors.game_logs import PlayerGameLogs, TeamGameLogs
from services.data_collection.collectors.injuries import OfficialInjuryReports, PlayerInjuries
from services.data_collection.collectors.matchups import TeamMatchups
from services.data_collection.collectors.reference import (
    PlayersInfo,
    SeasonRecord,
    TeamInfo,
    TeamRoster,
)
from services.data_collection.collectors.schedule import GameSchedule
from services.data_collection.collectors.season_stats import (
    AdvancedPlayerSeasonStats,
    AdvancedTeamSeasonStats,
)
from services.data_collection.nba_client import NBAClient

# Dependency-first, so a plan reads in the order it will run.
COLLECTOR_CLASSES = (
    SeasonRecord,
    TeamInfo,
    PlayersInfo,
    TeamRoster,
    TeamGameLogs,
    PlayerGameLogs,
    AdvancedPlayerSeasonStats,
    AdvancedTeamSeasonStats,
    GameSchedule,
    TeamMatchups,
    PlayerInjuries,
    OfficialInjuryReports,
)


def build_registry(client: NBAClient = None) -> dict:
    client = client or NBAClient()
    return {cls.name: cls(client=client) for cls in COLLECTOR_CLASSES}


# A table can be written at more than one grain, so the mapping is explicit: a
# collection always means the per-game log, never a season-total endpoint.
DATASET_FOR_TABLE = {cls.table: cls.name for cls in COLLECTOR_CLASSES}

TABLES = tuple(DATASET_FOR_TABLE)


def table_map(registry: dict) -> dict:
    """table -> dataset for one registry. Two collectors on one table would lose one."""
    return {collector.table: name for name, collector in registry.items()}


def dataset_for_table(table: str, mapping: dict) -> str:
    if table not in mapping:
        raise ValueError(
            f"No collector writes '{table}'. Known tables: {', '.join(sorted(mapping))}"
        )
    return mapping[table]
