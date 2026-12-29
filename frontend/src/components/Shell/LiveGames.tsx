import type { LiveScore } from '../../hooks/useLiveScores';
import type { Prediction } from '../../types/predictions';
import classes from './ScoresStrip.module.css';

interface LiveGamesProps {
    label: string;
    games: LiveScore[];
    picksById: Map<string, Prediction>;
    onOpenPick: (pick: Prediction) => void;
}

export function LiveGames({ label, games, picksById, onOpenPick }: LiveGamesProps) {
    if (games.length === 0) return null;

    return (
        <>
            <span className={classes.muted}>{label}</span>
            {games.map((game) => {
                const pick = picksById.get(game.game_id);
                const awayBehind = game.away_pts < game.home_pts;
                const homeBehind = game.home_pts < game.away_pts;
                return (
                    <button
                        key={game.game_id}
                        type="button"
                        className={classes.final}
                        onClick={() => pick && onOpenPick(pick)}
                        disabled={!pick}
                        title={pick ? 'Why the model picked this' : undefined}
                    >
                        <span className={awayBehind ? classes.loser : classes.winner}>{game.away_team} {game.away_pts}</span>
                        <span className={homeBehind ? classes.loser : classes.winner}>{game.home_team} {game.home_pts}</span>
                        {!game.is_final && <span className={classes.clock}>{game.status_text}</span>}
                    </button>
                );
            })}
            <span className={classes.divider} aria-hidden />
        </>
    );
}
