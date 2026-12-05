import math
import random

import numpy as np
import pandas as pd
import pytest
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression

from services.ml_model.explanations.breakdown import _shapley_points, _sigmoid, explain
from services.ml_model.explanations.explainers import EXPLAINERS, feature_contributions
from services.ml_model.explanations.features import GROUP_OTHER, GROUP_STRENGTH, uncatalogued
from services.ml_model.explanations.stored import (
    CONTRIBUTIONS_VERSION, SPACE_LOG_ODDS, SPACE_PROBABILITY, FeatureContribution, StoredContributions,
)
from services.ml_model.models.models_strategy import STRATEGY_REGISTRY

COLUMNS = ["diff_team_elo", "diff_adj_margin", "diff_pre_win_pct", "diff_days_rest", "diff_travel_km", "diff_top10"]


@pytest.fixture(scope="module")
def data():
    rng = np.random.default_rng(0)
    X = rng.normal(size=(400, len(COLUMNS)))
    y = (X[:, 0] + 0.5 * X[:, 2] + rng.normal(scale=0.8, size=400) > 0).astype(int)
    return pd.DataFrame(X, columns=COLUMNS), y


def _contributions(strategy, model, X):
    return feature_contributions(strategy, model, X.to_numpy(), X, np.zeros(X.shape[1]))


def test_linear_contributions_rebuild_the_log_odds(data):
    X, y = data
    model = LogisticRegression().fit(X.to_numpy(), y)
    rows = _contributions("logistic_regression", model, X)
    rebuilt = [row["base"] + sum(f["contribution"] for f in row["features"]) for row in rows]
    assert np.allclose(rebuilt, model.decision_function(X.to_numpy()))


def test_tree_contributions_rebuild_the_probability(data):
    X, y = data
    model = RandomForestClassifier(n_estimators=20, max_depth=4, random_state=0).fit(X.to_numpy(), y)
    rows = _contributions("random_forest", model, X)
    rebuilt = [row["base"] + sum(f["contribution"] for f in row["features"]) for row in rows]
    assert np.allclose(rebuilt, model.predict_proba(X.to_numpy())[:, 1])


@pytest.mark.parametrize("strategy, model", [
    ("logistic_regression", LogisticRegression()),
    ("random_forest", RandomForestClassifier(n_estimators=20, max_depth=4, random_state=0)),
])
def test_explain_ends_on_the_model_probability(data, strategy, model):
    X, y = data
    model.fit(X.to_numpy(), y)
    rows = _contributions(strategy, model, X)
    probabilities = model.predict_proba(X.to_numpy())[:, 1]
    for row, probability in zip(rows[:50], probabilities):
        explained = explain(StoredContributions.from_dict(row))
        assert explained["probability"] == pytest.approx(probability)
        assert explained["groups"][-1]["after"] == pytest.approx(probability)
        steps = explained["baseline"] * 100 + sum(group["points"] for group in explained["groups"])
        assert steps == pytest.approx(probability * 100)


def test_feature_points_sum_to_their_group(data):
    X, y = data
    model = LogisticRegression().fit(X.to_numpy(), y)
    explained = explain(StoredContributions.from_dict(_contributions("logistic_regression", model, X)[0]))
    for group in explained["groups"]:
        assert sum(f["points"] for f in group["features"]) == pytest.approx(group["points"])


def test_shapley_matches_a_hand_worked_two_group_case():
    base, a, b = 0.3, 1.2, -0.7
    expected_a = 0.5 * ((_sigmoid(base + a) - _sigmoid(base)) + (_sigmoid(base + a + b) - _sigmoid(base + b)))
    assert _shapley_points(base, {"a": a, "b": b})["a"] == pytest.approx(expected_a * 100)


def test_group_points_do_not_depend_on_feature_order():
    features = [FeatureContribution(column, 1.0, 0.0, push) for column, push in zip(COLUMNS, [2.0, -0.5, 0.8, -1.5, 0.3, 0.1])]
    shuffled = features[:]
    random.Random(1).shuffle(shuffled)

    def points(order):
        stored = StoredContributions(space=SPACE_LOG_ODDS, base=0.2, features=order)
        return {group["group"]: group["points"] for group in explain(stored)["groups"]}

    assert points(features) == pytest.approx(points(shuffled))


def test_probability_space_points_are_plain_sums():
    features = [FeatureContribution("diff_team_elo", 50, 0, 0.05), FeatureContribution("diff_adj_margin", 2, 0, 0.02)]
    explained = explain(StoredContributions(space=SPACE_PROBABILITY, base=0.56, features=features))
    assert explained["groups"][0]["group"] == GROUP_STRENGTH
    assert explained["groups"][0]["points"] == pytest.approx(7.0)
    assert explained["probability"] == pytest.approx(0.63)


def test_unknown_features_fall_into_other():
    stored = StoredContributions(space=SPACE_LOG_ODDS, base=0.0, features=[FeatureContribution("diff_new_thing", 1, 0, 0.4)])
    assert explain(stored)["groups"][0]["group"] == GROUP_OTHER
    assert uncatalogued(["diff_team_elo", "diff_new_thing"]) == ["diff_new_thing"]


def test_a_strategy_without_an_explainer_gets_none(data):
    X, _ = data
    assert feature_contributions("llm_forecaster", None, X.to_numpy(), X, np.zeros(X.shape[1])) == [None] * len(X)


def test_every_explainer_is_for_a_registered_strategy():
    assert set(EXPLAINERS) <= set(STRATEGY_REGISTRY)


def test_stored_contributions_round_trip_and_refuse_other_versions():
    stored = StoredContributions(space=SPACE_LOG_ODDS, base=0.1, features=[FeatureContribution("diff_team_elo", 3.0, 1.0, 0.2)])
    assert StoredContributions.from_dict(stored.to_dict()) == stored
    assert StoredContributions.from_dict({**stored.to_dict(), "version": CONTRIBUTIONS_VERSION + 1}) is None
    assert StoredContributions.from_dict({"intercept": 0.1, "features": []}) is None


def test_sigmoid_is_the_logistic_function():
    assert _sigmoid(0) == 0.5
    assert _sigmoid(math.log(3)) == pytest.approx(0.75)
