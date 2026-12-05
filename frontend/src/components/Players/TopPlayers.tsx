import type { PlayerOption } from '../../hooks/useLatestPlayerBoxScores';
import { Panel } from '../ui/Panel';
import { PlayerHeadShots } from '../ui/PlayerHeadShots';
import { SectionHeader } from '../ui/SectionHeader';

interface TopPlayersProps {
    topPlayers: PlayerOption[];
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div style={{ textAlign: 'center' }}>
            <div className="label" style={{ color: 'var(--text-3)' }}>{label}</div>
            <div style={{ fontVariantNumeric: 'tabular-nums', fontSize: 15 }}>
                {value}
            </div>
        </div>
    );
}

export function TopPlayers({ topPlayers }: TopPlayersProps) {
    return (
        <section style={{ marginBottom: 'var(--section-gap)' }}>
            <SectionHeader
                title="Top Performers"
                subtitle="Who put up the biggest numbers on the most recent slate"
            />

            {topPlayers.length === 0 ? (
                <div style={{ fontSize: 13, color: 'var(--text-3)', padding: '8px 0' }}>
                    No top players available.
                </div>
            ) : (
                <div className="rail">
                    <div style={{ display: 'flex', gap: 14, width: 'max-content' }}>
                        {topPlayers.map((player) => (
                            <Panel
                                key={player.player_id}
                                style={{
                                    width: 196,
                                    flexShrink: 0,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    gap: 10,
                                }}
                            >
                                <PlayerHeadShots playerId={player.player_id} name={player.player_name} />

                                <div style={{ alignSelf: 'stretch', textAlign: 'center', minWidth: 0 }}>
                                    <div
                                        style={{
                                            fontFamily: 'var(--serif)',
                                            fontSize: 15,
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                        }}
                                    >
                                        {player.player_name}
                                    </div>
                                    <span className="label" style={{ color: 'var(--text-3)' }}>
                                        {player.team_abbreviation}
                                    </span>
                                </div>

                                <div style={{ display: 'flex', gap: 16 }}>
                                    <Stat label="Pts" value={player.points} />
                                    <Stat label="Reb" value={player.rebounds} />
                                    <Stat label="Ast" value={player.assists} />
                                </div>
                            </Panel>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
