import { Panel } from './Panel';

export interface LeaderboardRow {
    rank: number;
    label: string;
    sublabel?: string;
    value: string | number;
    /** Drives the magnitude track; absent renders a plain list. */
    magnitude?: number;
}

interface LeaderboardProps {
    title: string;
    titleMeta?: string;
    unit?: string;
    rows: LeaderboardRow[];
    accent?: boolean;
    empty?: string;
    /** Caps the body and scrolls, so boards sharing a row stay level. */
    maxHeight?: number;
}

export function Leaderboard({ title, titleMeta, unit = '', rows, accent, empty = 'No data yet.', maxHeight }: LeaderboardProps) {
    const peak = Math.max(...rows.map((row) => row.magnitude ?? 0), 0);

    const body = rows.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--text-3)' }}>{empty}</div>
    ) : (
        rows.map((row, index) => {
                    const isLeader = index === 0;
                    // Zero-based, or a tenth of a rebound reads as a big gap.
                    const fill = peak > 0 && row.magnitude !== undefined
                        ? (row.magnitude / peak) * 100
                        : null;

                    return (
                        <div
                            key={`${row.rank}-${row.label}`}
                            style={{
                                position: 'relative',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 12,
                                padding: '7px 8px 7px 6px',
                                borderBottom: index === rows.length - 1 ? 'none' : '1px solid var(--rule)',
                            }}
                        >
                            {fill !== null && (
                                <span
                                    aria-hidden
                                    style={{
                                        position: 'absolute',
                                        left: 0,
                                        top: 2,
                                        bottom: 2,
                                        width: `${fill}%`,
                                        background: isLeader ? 'rgba(var(--good-rgb), 0.14)' : 'rgba(var(--good-rgb), 0.05)',
                                        borderRight: isLeader ? '2px solid var(--accent)' : 'none',
                                        pointerEvents: 'none',
                                    }}
                                />
                            )}

                            <span
                                style={{
                                    position: 'relative',
                                    width: 18,
                                    flexShrink: 0,
                                    fontSize: 12,
                                    fontWeight: 700,
                                    color: isLeader ? 'var(--accent)' : 'var(--text-3)',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {row.rank}
                            </span>

                            <div style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                                <div
                                    style={{
                                        fontWeight: isLeader ? 600 : 400,
                                        color: 'var(--text)',
                                        fontSize: 13,
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                    }}
                                    title={row.label}
                                >
                                    {row.label}
                                </div>
                                {row.sublabel && (
                                    <div
                                        style={{
                                            fontSize: 11,
                                            color: 'var(--text-2)',
                                            whiteSpace: 'nowrap',
                                            overflow: 'hidden',
                                            textOverflow: 'ellipsis',
                                        }}
                                        title={row.sublabel}
                                    >
                                        {row.sublabel}
                                    </div>
                                )}
                            </div>

                            <div
                                style={{
                                    position: 'relative',
                                    flexShrink: 0,
                                    fontWeight: 700,
                                    fontSize: 13,
                                    color: isLeader ? 'var(--accent)' : 'var(--text)',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {row.value}{unit}
                            </div>
                        </div>
                    );
        })
    );

    return (
        <Panel title={title} titleMeta={titleMeta} accent={accent} style={{ width: '100%' }}>
            {maxHeight === undefined ? body : (
                <div className="scroll-y" style={{ maxHeight }}>
                    {body}
                </div>
            )}
        </Panel>
    );
}
