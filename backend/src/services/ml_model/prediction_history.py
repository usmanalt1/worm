"""Durable store for live predictions, graded against dim_games at read time.

The Redis cache holds one run, so without this nothing survives to grade.
"""

from logging import getLogger

import pandas as pd
from django.utils import timezone

from app.models import DimGames, ModelPredictionHistory
from services.ml_model.explanations.breakdown import explain
from services.ml_model.explanations.stored import StoredContributions

logger = getLogger(__name__)

SOURCE_NIGHTLY = "nightly"
SOURCE_PREGAME = "pregame"
UNIQUE_FIELDS = ["strategy", "season", "season_type", "game_id", "source"]

# mirrors api.model_api.PredictionHistoryOutput
_READ_FIELDS = [
    "game_id", "game_date", "season", "season_type", "home_team_name",
    "away_team_name", "home_win_probability", "predicted_home_win",
]


def _played_game_ids(season: str, season_type: str) -> set:
    return set(
        DimGames.objects.filter(season=season, season_type=season_type)
        .exclude(home_wl__isnull=True)
        .values_list("game_id", flat=True)
    )


def persist_predictions(
    strategy: str, season: str, season_type: str, predictions: pd.DataFrame,
    source: str = SOURCE_NIGHTLY,
) -> dict:
    """Upsert one row per predicted game, skipping played ones: the stored row was
    written before tip-off and overwriting it would be hindsight."""
    if predictions is None or predictions.empty:
        logger.info(f"No predictions to persist for {strategy}/{season}/{season_type}")
        return {"received": 0, "written": 0, "skipped_played": 0}

    already_played = _played_game_ids(season=season, season_type=season_type)
    fresh = predictions[~predictions["game_id"].isin(already_played)]
    skipped = len(predictions) - len(fresh)
    if skipped:
        logger.warning(
            f"Skipped {skipped} prediction(s) for {season} games that already have a "
            f"result - dim_games may have been stale when this ran"
        )

    if fresh.empty:
        return {"received": len(predictions), "written": 0, "skipped_played": skipped}

    predicted_at = timezone.now()
    rows = [
        ModelPredictionHistory(
            strategy=strategy,
            season=season,
            season_type=season_type,
            game_id=record["game_id"],
            game_date=record.get("game_date"),
            home_team_id=record.get("home_team_id"),
            home_team_name=record.get("home_team_name"),
            away_team_name=record.get("away_team_name"),
            home_win_probability=float(record["home_win_probability"]),
            predicted_home_win=bool(record["predicted_home_win"]),
            predicted_at=predicted_at,
            source=source,
            feature_contributions=record.get("feature_contributions"),
        )
        for record in fresh.to_dict(orient="records")
    ]

    ModelPredictionHistory.objects.bulk_create(
        rows,
        update_conflicts=True,
        unique_fields=UNIQUE_FIELDS,
        update_fields=[
            "game_date", "home_team_id", "home_team_name", "away_team_name",
            "home_win_probability", "predicted_home_win", "predicted_at",
            "feature_contributions",
        ],
        batch_size=1000,
    )

    logger.info(f"Persisted {len(rows)} {source} prediction(s) for {strategy}/{season}/{season_type}")
    return {"received": len(predictions), "written": len(rows), "skipped_played": skipped}


def read_graded(
    strategy: str, season: str, season_type: str, graded_only: bool = False, source: str = None,
) -> list:
    """Stored predictions with `actual_home_win` joined from dim_games, null if unplayed.

    One row per game: the given source's, else whichever was written last.
    """
    rows = ModelPredictionHistory.objects.filter(
        strategy=strategy, season=season, season_type=season_type,
    )
    if source:
        rows = rows.filter(source=source)
    latest = rows.order_by("game_id", "-predicted_at").distinct("game_id").values(*_READ_FIELDS)
    stored = sorted(latest, key=lambda row: (row["game_date"] is None, row["game_date"]))
    if not stored:
        return []

    results = dict(
        DimGames.objects
        .filter(season=season, season_type=season_type)
        .values_list("game_id", "home_wl")
    )

    records = []
    for row in stored:
        wl = results.get(row["game_id"])
        actual = None if wl is None else wl == "W"
        if graded_only and actual is None:
            continue
        records.append({
            **row,
            "actual_home_win": actual,
            "matchup": f"{row['home_team_name']} vs {row['away_team_name']}",
        })

    return records


def read_explanation(strategy: str, game_id: str) -> dict | None:
    """The latest stored prediction for a game, broken down by feature group."""
    row = (
        ModelPredictionHistory.objects
        .filter(strategy=strategy, game_id=game_id, feature_contributions__isnull=False)
        .order_by("-predicted_at")
        .values(*_READ_FIELDS, "strategy", "feature_contributions", "predicted_at", "source")
        .first()
    )
    if row is None:
        return None

    stored = StoredContributions.from_dict(row.pop("feature_contributions"))
    if stored is None:
        logger.warning(f"Unreadable feature_contributions version for {strategy}/{game_id}")
        return None
    return {**row, **explain(stored)}
