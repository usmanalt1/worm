from dataclasses import asdict, dataclass

# Bump when the stored shape changes; from_dict refuses any other version.
CONTRIBUTIONS_VERSION = 1

SPACE_LOG_ODDS = "log_odds"
SPACE_PROBABILITY = "probability"


@dataclass(frozen=True)
class FeatureContribution:
    feature: str
    # home minus away
    value: float
    # the training mean of value, which a contribution is measured from
    typical: float
    contribution: float


@dataclass(frozen=True)
class StoredContributions:
    """base + the sum of contributions is the model's output, in `space`."""
    space: str
    base: float
    features: list[FeatureContribution]
    version: int = CONTRIBUTIONS_VERSION

    def to_dict(self) -> dict:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict) -> "StoredContributions | None":
        """None for a version this code doesn't read, rather than guessing at its shape."""
        if data.get("version") != CONTRIBUTIONS_VERSION:
            return None
        return cls(
            space=data["space"],
            base=data["base"],
            features=[FeatureContribution(**feature) for feature in data["features"]],
            version=data["version"],
        )
