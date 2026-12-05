import math
from collections import defaultdict
from itertools import combinations

from services.ml_model.explanations.features import describe
from services.ml_model.explanations.stored import SPACE_LOG_ODDS, FeatureContribution, StoredContributions


def _sigmoid(log_odds: float) -> float:
    return 1 / (1 + math.exp(-log_odds))


def _shapley_points(base: float, group_log_odds: dict[str, float]) -> dict[str, float]:
    """Each group's change to the probability, averaged over every order the groups could be added in.

    Exact over all subsets, which is cheap at the 6-7 groups a model has.
    """
    groups = list(group_log_odds)
    n = len(groups)
    points = {}
    for group in groups:
        others = [other for other in groups if other != group]
        total = 0.0
        for size in range(n):
            weight = math.factorial(size) * math.factorial(n - size - 1) / math.factorial(n)
            for subset in combinations(others, size):
                before = base + sum(group_log_odds[other] for other in subset)
                total += weight * (_sigmoid(before + group_log_odds[group]) - _sigmoid(before))
        points[group] = total * 100
    return points


def _feature_rows(features: list[FeatureContribution], group_points: float, space: str) -> list[dict]:
    group_total = sum(feature.contribution for feature in features)
    rows = []
    for feature in sorted(features, key=lambda f: -abs(f.contribution)):
        if space == SPACE_LOG_ODDS:
            # a log-odds push has no probability value alone, so it takes its share of the group's
            points = group_points * feature.contribution / group_total if group_total else 0.0
        else:
            points = feature.contribution * 100
        info = describe(feature.feature)
        rows.append({
            "label": info.label, "kind": info.kind,
            "value": feature.value, "typical": feature.typical, "points": points,
        })
    return rows


def explain(stored: StoredContributions) -> dict:
    """Points per feature group, biggest first, walked from the typical game to the final probability."""
    grouped = defaultdict(list)
    for feature in stored.features:
        grouped[describe(feature.feature).group].append(feature)
    group_totals = {group: sum(f.contribution for f in features) for group, features in grouped.items()}

    if stored.space == SPACE_LOG_ODDS:
        baseline = _sigmoid(stored.base)
        points = _shapley_points(stored.base, group_totals)
    else:
        baseline = stored.base
        points = {group: total * 100 for group, total in group_totals.items()}

    probability = baseline
    groups = []
    for group in sorted(points, key=lambda g: -abs(points[g])):
        before = probability
        probability += points[group] / 100
        groups.append({
            "group": group,
            "before": before,
            "after": probability,
            "points": points[group],
            "features": _feature_rows(grouped[group], points[group], stored.space),
        })

    return {"space": stored.space, "baseline": baseline, "probability": probability, "groups": groups}
