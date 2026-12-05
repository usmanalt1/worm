import { useState } from 'react';
import { useTeamPair } from '../../context/TeamColoursProvider';
import type { Prediction } from '../../types/predictions';
import { parseAwayTeam, shortDate } from '../../utils/predictions';
import { PredictionModal } from '../Shell/PredictionModal';

interface HomeSlateProps {
    tonight: Prediction[];
    lastNight: Prediction[];
    loading: boolean;
}

const DAY = { weekday: 'short', month: 'short', day: 'numeric' } as const;

function Swatch({ colour }: { colour: string }) {
    return <span aria-hidden style={{ width: 10, height: 10, borderRadius: 3, background: colour, flexShrink: 0 }} />;
}

function Pick({ game, onExplain }: { game: Prediction; onExplain: () => void }) {
    const awayName = parseAwayTeam(game.matchup, game.home_team_name);
    const { away, home } = useTeamPair(awayName, game.home_team_name);
    const homePct = Math.round(game.home_win_probability * 100);
    const awayPct = 100 - homePct;
    const homeFavoured = homePct >= 50;

    const side = (name: string, colour: string, pct: number, favoured: boolean) => (
        <>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: favoured ? 600 : 400, minWidth: 0 }}>
                <Swatch colour={colour} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
            </span>
            <span style={{ fontWeight: 700, fontSize: 17, color: favoured ? 'var(--text)' : 'var(--text-3)' }}>{pct}%</span>
        </>
    );

    return (
        <li style={{ borderTop: '1px solid var(--rule)', padding: '12px 0' }}>
            <div className="num" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '2px 12px', alignItems: 'center', fontSize: 15 }}>
                {side(awayName, away.colour, awayPct, !homeFavoured)}
                {side(game.home_team_name, home.colour, homePct, homeFavoured)}
            </div>
            <div aria-hidden style={{ display: 'flex', gap: 2, height: 6, marginTop: 10 }}>
                <span style={{ width: `${awayPct}%`, background: away.colour, borderRadius: '3px 0 0 3px' }} />
                <span style={{ flex: 1, background: home.colour, borderRadius: '0 3px 3px 0' }} />
            </div>
            <button
                type="button"
                onClick={onExplain}
                style={{ all: 'unset', cursor: 'pointer', marginTop: 8, fontSize: 13, fontWeight: 600, color: 'var(--accent)' }}
            >
                Why {homeFavoured ? game.home_team_name : awayName} ›
            </button>
        </li>
    );
}

function Result({ game }: { game: Prediction }) {
    const awayName = parseAwayTeam(game.matchup, game.home_team_name);
    const pickedHome = game.predicted_home_win;
    const picked = pickedHome ? game.home_team_name : awayName;
    const pct = Math.round((pickedHome ? game.home_win_probability : 1 - game.home_win_probability) * 100);
    const correct = game.predicted_home_win === game.actual_home_win;

    return (
        <li className="num" style={{ display: 'flex', alignItems: 'baseline', gap: 10, borderTop: '1px solid var(--rule)', padding: '9px 0', fontSize: 14 }}>
            <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ fontWeight: game.actual_home_win ? 400 : 600 }}>{awayName}</span>
                <span style={{ color: 'var(--text-3)' }}> @ </span>
                <span style={{ fontWeight: game.actual_home_win ? 600 : 400 }}>{game.home_team_name}</span>
                <span style={{ display: 'block', fontSize: 12, color: 'var(--text-3)' }}>Picked {picked} at {pct}%</span>
            </span>
            <span style={{ fontSize: 12, fontWeight: 600, color: correct ? 'var(--good)' : 'var(--bad)' }}>
                {correct ? 'Correct' : 'Missed'}
            </span>
        </li>
    );
}

const listStyle = { listStyle: 'none', margin: 0, padding: 0 } as const;

export function HomeSlate({ tonight, lastNight, loading }: HomeSlateProps) {
    const hits = lastNight.filter((game) => game.predicted_home_win === game.actual_home_win).length;
    const [openPick, setOpenPick] = useState<Prediction | null>(null);

    return (
        <>
            <section>
                <h2 style={{ marginBottom: 2 }}>{tonight[0] ? `Next up · ${shortDate(tonight[0].game_date, DAY)}` : 'Next up'}</h2>
                <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 10 }}>Model win probability for each side.</p>
                {tonight.length > 0 ? (
                    <ul style={listStyle}>{tonight.map((game) => <Pick key={game.game_id} game={game} onExplain={() => setOpenPick(game)} />)}</ul>
                ) : (
                    <p style={{ fontSize: 14, color: 'var(--text-3)' }}>{loading ? 'Loading predictions…' : 'No upcoming games predicted yet.'}</p>
                )}
            </section>

            {lastNight.length > 0 && (
                <section>
                    <h2 style={{ marginBottom: 2 }}>Last results · {shortDate(lastNight[0].game_date, DAY)}</h2>
                    <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 10 }}>{hits} of {lastNight.length} called right.</p>
                    <ul style={listStyle}>{lastNight.map((game) => <Result key={game.game_id} game={game} />)}</ul>
                </section>
            )}
            <PredictionModal game={openPick} onClose={() => setOpenPick(null)} />
        </>
    );
}
