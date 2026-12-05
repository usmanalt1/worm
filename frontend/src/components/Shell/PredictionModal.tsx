import { Modal } from '@mantine/core';
import type { Prediction } from '../../types/predictions';
import { parseAwayTeam, shortDate } from '../../utils/predictions';
import { ModelCall } from '../ui/PredictionExplainer';

export function PredictionModal({ game, onClose }: { game: Prediction | null; onClose: () => void }) {
    const title = game
        ? `${parseAwayTeam(game.matchup, game.home_team_name)} at ${game.home_team_name} · ${shortDate(game.game_date)}`
        : '';

    return (
        <Modal opened={game !== null} onClose={onClose} size="xl" title={title} styles={{ title: { fontWeight: 700 } }}>
            <ModelCall gameId={game?.game_id ?? null} />
        </Modal>
    );
}
