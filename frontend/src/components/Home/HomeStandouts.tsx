import { Link } from 'react-router-dom';
import type { PlayerOption } from '../../hooks/useLatestPlayerBoxScores';
import { PlayerHeadShots } from '../ui/PlayerHeadShots';
import { TeamChip } from '../ui/TeamChip';

const SHOWN = 3;

export function HomeStandouts({ players }: { players: PlayerOption[] }) {
    if (players.length === 0) return null;

    return (
        <section>
            <h2 style={{ marginBottom: 2 }}>Last night's best</h2>
            <p style={{ fontSize: 13, color: 'var(--text-3)', marginBottom: 10 }}>The biggest lines from the latest games.</p>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {players.slice(0, SHOWN).map((player) => (
                    <li
                        key={player.player_id}
                        style={{ display: 'flex', alignItems: 'center', gap: 12, borderTop: '1px solid var(--rule)', padding: '8px 0' }}
                    >
                        <span style={{ width: 60, height: 44, flexShrink: 0, overflow: 'hidden', borderRadius: 4, background: 'var(--surface)', display: 'flex', justifyContent: 'center' }}>
                            <PlayerHeadShots playerId={player.player_id} name={player.player_name} height={44} />
                        </span>
                        <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 15 }}>
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{player.player_name}</span>
                                <TeamChip team={player.team_abbreviation} />
                            </span>
                            <span className="num" style={{ display: 'block', fontSize: 13, color: 'var(--text-2)' }}>
                                <strong style={{ color: 'var(--text)' }}>{player.points} pts</strong> · {player.rebounds} reb · {player.assists} ast
                            </span>
                        </span>
                    </li>
                ))}
            </ol>
            <Link to="/players" style={{ display: 'inline-block', marginTop: 8, fontSize: 14, fontWeight: 600 }}>More on Players →</Link>
        </section>
    );
}
