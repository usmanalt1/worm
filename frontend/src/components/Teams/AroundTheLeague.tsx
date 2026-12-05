import { useMemo, useState } from 'react';
import { usePredictionHistory } from '../../context/predictionHistoryContext';
import { useTeamPair, type TeamColours } from '../../context/TeamColoursProvider';
import { useLatestGames, type LatestGame } from '../../hooks/useLatestGames';
import type { Prediction } from '../../types/predictions';
import { shortDate } from '../../utils/predictions';
import { BoxScore } from '../Shell/BoxScore';
import { TeamChip } from '../ui/TeamChip';

const DAY = { weekday: 'long', month: 'short', day: 'numeric' } as const;

function TeamLine({ name, pts, colours, won }: { name: string; pts: number; colours: TeamColours; won: boolean }) {
    return (
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14 }}>
            <TeamChip team={colours} />
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: won ? 600 : 400, color: won ? 'var(--text)' : 'var(--text-2)' }}>
                {name}
            </span>
            <span className="num" style={{ fontWeight: won ? 700 : 400, color: won ? 'var(--text)' : 'var(--text-2)' }}>{pts}</span>
        </span>
    );
}

function Verdict({ game, call, awayAbbr, homeAbbr }: { game: LatestGame; call: Prediction | undefined; awayAbbr: string; homeAbbr: string }) {
    if (!call) return <span style={{ color: 'var(--text-3)' }}>No prediction for this game</span>;

    const pickedHome = call.predicted_home_win;
    const picked = pickedHome ? homeAbbr : awayAbbr;
    const pct = Math.round((pickedHome ? call.home_win_probability : 1 - call.home_win_probability) * 100);
    const correct = pickedHome === (game.home_pts > game.away_pts);

    return (
        <>
            <span style={{ color: 'var(--text-2)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Picked {picked} · {pct}%
            </span>
            <span style={{ fontWeight: 600, color: correct ? 'var(--good)' : 'var(--bad)', flexShrink: 0 }}>
                {correct ? 'Correct' : 'Missed'}
            </span>
        </>
    );
}

function GameCard({ game, call, onOpen }: { game: LatestGame; call: Prediction | undefined; onOpen: () => void }) {
    const { away, home } = useTeamPair(game.away_team_name, game.home_team_name);
    const homeWon = game.home_pts > game.away_pts;

    return (
        <button
            type="button"
            onClick={onOpen}
            disabled={!game.game_id}
            title={game.game_id ? 'Open box score' : undefined}
            style={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                gap: 6,
                font: 'inherit',
                textAlign: 'left',
                color: 'var(--text)',
                background: 'transparent',
                border: '1px solid var(--rule)',
                borderRadius: 4,
                padding: '12px 14px',
                cursor: game.game_id ? 'pointer' : 'default',
                minWidth: 0,
            }}
        >
            <TeamLine name={game.away_team_name} pts={game.away_pts} colours={away} won={!homeWon} />
            <TeamLine name={game.home_team_name} pts={game.home_pts} colours={home} won={homeWon} />
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, borderTop: '1px solid var(--rule)', paddingTop: 8, marginTop: 2 }}>
                <Verdict game={game} call={call} awayAbbr={away.abbr} homeAbbr={home.abbr} />
            </span>
        </button>
    );
}

export function AroundTheLeague({ season }: { season: string | null }) {
    const { games, loading } = useLatestGames(season);
    const { graded } = usePredictionHistory();
    const [openGameId, setOpenGameId] = useState<string | null>(null);

    const callsById = useMemo(() => new Map(graded.map((call) => [call.game_id, call])), [graded]);
    const days = useMemo(() => {
        const byDay = new Map<string, LatestGame[]>();
        for (const game of games) {
            const day = game.game_date.slice(0, 10);
            byDay.set(day, [...(byDay.get(day) ?? []), game]);
        }
        return [...byDay.entries()].sort(([a], [b]) => b.localeCompare(a));
    }, [games]);

    if (loading) return <p style={{ fontSize: 14, color: 'var(--text-3)' }}>Loading results…</p>;
    if (days.length === 0) return <p style={{ fontSize: 14, color: 'var(--text-3)' }}>No recent results for {season ?? 'this season'}.</p>;

    return (
        <>
            {days.map(([day, dayGames]) => {
                const calls = dayGames.map((game) => (game.game_id ? callsById.get(game.game_id) : undefined)).filter((call) => call !== undefined);
                const right = calls.filter((call) => call.predicted_home_win === call.actual_home_win).length;
                return (
                    <div key={day} style={{ marginBottom: 24 }}>
                        <h3 style={{ display: 'flex', alignItems: 'baseline', gap: 12, fontSize: 19, margin: '0 0 10px' }}>
                            {shortDate(day, DAY)}
                            {calls.length > 0 && (
                                <span className="label" style={{ fontFamily: 'var(--sans)' }}>{right} of {calls.length} called right</span>
                            )}
                        </h3>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 270px), 1fr))', gap: 12 }}>
                            {dayGames.map((game) => (
                                <GameCard
                                    key={game.game_id ?? `${game.away_team_name}-${game.home_team_name}`}
                                    game={game}
                                    call={game.game_id ? callsById.get(game.game_id) : undefined}
                                    onOpen={() => game.game_id && setOpenGameId(game.game_id)}
                                />
                            ))}
                        </div>
                    </div>
                );
            })}
            <BoxScore gameId={openGameId} onClose={() => setOpenGameId(null)} />
        </>
    );
}
