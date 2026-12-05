import { CARD_WIDTH, PredictionBar } from '../ui/PredictionBar';
import { parseAwayTeam } from '../../utils/predictions';
import type { Prediction } from '../../types/predictions';

interface HomePredictionRailProps {
    predictions: Prediction[];
    empty?: string;
    wrap?: boolean;
}

const WRAP_GRID = {
    display: 'grid',
    gridTemplateColumns: `repeat(auto-fill, minmax(${CARD_WIDTH}px, 1fr))`,
    gap: 14,
};

export function HomePredictionRail({ predictions, empty = 'Nothing to show yet.', wrap = false }: HomePredictionRailProps) {
    if (predictions.length === 0) {
        return <div style={{ fontSize: 13, color: 'var(--paper-faint)', padding: '8px 0' }}>{empty}</div>;
    }

    const cards = predictions.map((prediction) => (
        <PredictionBar
            key={prediction.game_id}
            homeTeam={prediction.home_team_name}
            awayTeam={parseAwayTeam(prediction.matchup, prediction.home_team_name)}
            homeWinProbability={prediction.home_win_probability}
            predictedHomeWin={prediction.predicted_home_win}
            actualHomeWin={prediction.actual_home_win}
            gameDate={prediction.game_date}
            fluid={wrap}
        />
    ));

    if (wrap) {
        return <div style={WRAP_GRID}>{cards}</div>;
    }

    return (
        <div className="rail">
            <div className="grid-3-rows">{cards}</div>
        </div>
    );
}
