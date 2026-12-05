from typing import Protocol

import numpy as np
import pandas as pd

from services.ml_model.explanations.stored import (
    SPACE_LOG_ODDS, SPACE_PROBABILITY, FeatureContribution, StoredContributions,
)

HOME_WIN = 1


class Explainer(Protocol):
    space: str

    def contributions(self, model, X_scaled: np.ndarray) -> tuple[float, np.ndarray]:
        """(base, rows x features) such that base + a row's sum is the model's output in `space`."""
        ...


class LinearExplainer:
    space = SPACE_LOG_ODDS

    def contributions(self, model, X_scaled: np.ndarray) -> tuple[float, np.ndarray]:
        return float(model.intercept_[0]), X_scaled * model.coef_[0]


class TreeExplainer:
    space = SPACE_PROBABILITY

    def contributions(self, model, X_scaled: np.ndarray) -> tuple[float, np.ndarray]:
        # imported here so the API process doesn't load shap at startup
        import shap

        home_win = list(model.classes_).index(HOME_WIN)
        explanation = shap.TreeExplainer(model)(X_scaled)
        return float(explanation.base_values[0, home_win]), explanation.values[:, :, home_win]


EXPLAINERS: dict[str, Explainer] = {
    "logistic_regression": LinearExplainer(),
    "random_forest": TreeExplainer(),
}


def feature_contributions(
    strategy: str, model, X_scaled: np.ndarray, X_raw: pd.DataFrame, typical: np.ndarray,
) -> list[dict | None]:
    """One StoredContributions dict per row, or None per row for a strategy with no explainer."""
    explainer = EXPLAINERS.get(strategy)
    if explainer is None:
        return [None] * len(X_raw)

    base, contributions = explainer.contributions(model, X_scaled)
    columns = list(X_raw.columns)
    return [
        StoredContributions(
            space=explainer.space,
            base=base,
            features=[
                FeatureContribution(feature=column, value=float(value), typical=float(mean), contribution=float(push))
                for column, value, mean, push in zip(columns, raw_row, typical, row)
            ],
        ).to_dict()
        for raw_row, row in zip(X_raw.to_numpy(), contributions)
    ]
