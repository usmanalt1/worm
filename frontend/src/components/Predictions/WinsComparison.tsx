import { useMemo } from 'react';
import { useTeamResolver } from '../../context/TeamColoursProvider';
import type { Prediction } from '../../types/predictions';
import { parseAwayTeam } from '../../utils/predictions';

interface TeamTally {
    team: string;
    games: number;
    predicted: number;
    actual: number;
}

// A team the model misjudged by this many wins or more gets the orange connector.
const MISREAD_WINS = 4;

// Graded games only, so predicted and actual are counted over exactly the same games.
function tally(predictions: Prediction[]): TeamTally[] {
    const teams = new Map<string, TeamTally>();
    const entry = (team: string) => {
        if (!teams.has(team)) teams.set(team, { team, games: 0, predicted: 0, actual: 0 });
        return teams.get(team)!;
    };

    for (const game of predictions) {
        if (typeof game.actual_home_win !== 'boolean') continue;
        const home = entry(game.home_team_name);
        const away = entry(parseAwayTeam(game.matchup, game.home_team_name));
        home.games += 1;
        away.games += 1;
        (game.predicted_home_win ? home : away).predicted += 1;
        (game.actual_home_win ? home : away).actual += 1;
    }

    return [...teams.values()].sort((a, b) => b.predicted - a.predicted || b.actual - a.actual);
}

export function WinsComparison({ predictions }: { predictions: Prediction[] }) {
    const rows = useMemo(() => tally(predictions), [predictions]);
    const resolveTeam = useTeamResolver();
    const scale = Math.max(1, ...rows.map((row) => row.games));
    const at = (wins: number) => `${(wins / scale) * 100}%`;

    if (rows.length === 0) {
        return <p style={{ fontSize: 14, color: 'var(--text-3)' }}>No graded games in this run yet.</p>;
    }

    return (
        <div>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-2)', marginBottom: 12 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--accent)' }} />
                    Model's wins
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 2, height: 14, background: 'var(--text)' }} />
                    Actual wins
                </span>
                <span style={{ color: 'var(--text-3)' }}>Orange line: off by {MISREAD_WINS} or more</span>
            </div>

            <ol
                className="num"
                style={{ listStyle: 'none', margin: 0, padding: 0, columns: '2 420px', columnGap: 40, fontSize: 14 }}
            >
                {rows.map((row) => {
                    const diff = row.actual - row.predicted;
                    const misread = Math.abs(diff) >= MISREAD_WINS;
                    return (
                        <li
                            key={row.team}
                            style={{ breakInside: 'avoid', display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr) 76px', gap: 12, alignItems: 'center', padding: '5px 0' }}
                        >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                                <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, flexShrink: 0, background: resolveTeam(row.team)?.colour ?? 'var(--track)' }} />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.team}</span>
                            </span>
                            <span aria-hidden style={{ position: 'relative', height: 16 }}>
                                <span style={{ position: 'absolute', left: 0, right: 0, top: 7, height: 2, background: 'var(--track)' }} />
                                <span
                                    style={{
                                        position: 'absolute', top: 7, height: 2,
                                        left: at(Math.min(row.predicted, row.actual)),
                                        width: at(Math.abs(diff)),
                                        background: misread ? 'var(--bad)' : 'var(--text-3)',
                                    }}
                                />
                                <span style={{ position: 'absolute', top: 3, left: at(row.predicted), width: 10, height: 10, marginLeft: -5, borderRadius: '50%', background: 'var(--accent)' }} />
                                <span style={{ position: 'absolute', top: 0, left: at(row.actual), width: 2, height: 16, marginLeft: -1, background: 'var(--text)' }} />
                            </span>
                            <span style={{ textAlign: 'right', color: misread ? 'var(--bad)' : 'var(--text-2)' }}>
                                {row.predicted}
                                <span style={{ color: 'var(--text-3)' }}> / </span>
                                {row.actual}
                            </span>
                            <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
                                Predicted {row.predicted} wins, actual {row.actual}, of {row.games} games.
                            </span>
                        </li>
                    );
                })}
            </ol>
            <p style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 10 }}>
                Wins counted only over the games this run graded, so a long line is a team the model kept getting wrong.
            </p>
        </div>
    );
}
