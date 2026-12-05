import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ConfidenceBucket } from '../../utils/modelStats';

interface CalibrationChartProps {
    buckets: ConfidenceBucket[];
}

const BAR_HEIGHT = 14;
const ROW_HEIGHT = BAR_HEIGHT + 6;
const GRID = [0, 25, 50, 75, 100];
const COLUMNS = '62px minmax(0, 1fr) 42px';

function LegendKey({ swatch, label }: { swatch: ReactNode; label: string }) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {swatch}
            <span className="label" style={{ color: 'var(--text-2)' }}>{label}</span>
        </span>
    );
}

/** Reliability plot: a bar short of its tick means the model oversold that band. */
export function CalibrationChart({ buckets }: CalibrationChartProps) {
    const [hovered, setHovered] = useState<number | null>(null);

    return (
        <div>
            <div style={{ display: 'flex', gap: 18, marginBottom: 16, flexWrap: 'wrap' }}>
                <LegendKey
                    label="Actually right"
                    swatch={<span style={{ width: 14, height: 8, borderRadius: '0 2px 2px 0', background: 'var(--accent)' }} />}
                />
                <LegendKey
                    label="Claimed confidence"
                    swatch={<span style={{ width: 2, height: 12, background: 'var(--text)' }} />}
                />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {buckets.map((bucket, index) => {
                    const empty = bucket.games === 0;
                    const dimmed = hovered !== null && hovered !== index;

                    return (
                        <div
                            key={bucket.floor}
                            onMouseEnter={() => setHovered(index)}
                            onMouseLeave={() => setHovered(null)}
                            style={{
                                display: 'grid',
                                gridTemplateColumns: COLUMNS,
                                alignItems: 'center',
                                gap: 12,
                                opacity: dimmed ? 0.55 : 1,
                                transition: 'opacity 120ms',
                            }}
                        >
                            <span className="label" style={{ color: 'var(--text-2)' }}>{bucket.label}</span>

                            <div style={{ position: 'relative', height: ROW_HEIGHT, display: 'flex', alignItems: 'center' }}>
                                <div style={{ position: 'absolute', inset: '3px 0', background: 'var(--track)', borderRadius: 2 }} />

                                {GRID.slice(1, -1).map((tick) => (
                                    <div
                                        key={tick}
                                        aria-hidden
                                        style={{
                                            position: 'absolute',
                                            left: `${tick}%`,
                                            top: 0,
                                            bottom: 0,
                                            width: 1,
                                            background: 'var(--rule)',
                                        }}
                                    />
                                ))}

                                {!empty && (
                                    <>
                                        <div
                                            style={{
                                                position: 'relative',
                                                height: BAR_HEIGHT,
                                                width: `${bucket.realised * 100}%`,
                                                background: 'var(--accent)',
                                                borderRadius: '0 4px 4px 0',
                                            }}
                                        />
                                        {/* Overhangs the track top and bottom so it reads as a
                                            target marker whether it lands on the bar or on the
                                            empty track, and is ringed in the surface colour so it
                                            stays legible crossing the bar. */}
                                        <div
                                            style={{
                                                position: 'absolute',
                                                left: `${bucket.claimed * 100}%`,
                                                top: -4,
                                                height: ROW_HEIGHT + 8,
                                                width: 2,
                                                marginLeft: -1,
                                                background: 'var(--text)',
                                                // A ring, not borders: border-box leaves a
                                                // 2px-wide element no fill at all.
                                                boxShadow: '0 0 0 2px var(--bg)',
                                            }}
                                        />
                                    </>
                                )}

                                {empty && (
                                    <span style={{ position: 'relative', fontSize: 11, color: 'var(--text-3)', paddingLeft: 8 }}>
                                        no games
                                    </span>
                                )}
                            </div>

                            <span
                                style={{
                                    fontSize: 13,
                                    fontWeight: 600,
                                    textAlign: 'right',
                                    color: empty ? 'var(--text-3)' : 'var(--text)',
                                    fontVariantNumeric: 'tabular-nums',
                                }}
                            >
                                {empty ? '—' : `${Math.round(bucket.realised * 100)}%`}
                            </span>
                        </div>
                    );
                })}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: COLUMNS, gap: 12, marginTop: 6 }}>
                <span />
                <div style={{ position: 'relative', height: 14 }}>
                    {GRID.map((tick) => (
                        <span
                            key={tick}
                            className="label"
                            style={{
                                position: 'absolute',
                                left: `${tick}%`,
                                transform: tick === 0 ? 'none' : tick === 100 ? 'translateX(-100%)' : 'translateX(-50%)',
                                color: 'var(--text-3)',
                            }}
                        >
                            {tick}%
                        </span>
                    ))}
                </div>
                <span />
            </div>

            <div style={{ marginTop: 12, minHeight: 18, fontSize: 12, color: 'var(--text-2)' }}>
                {hovered !== null && buckets[hovered].games > 0 ? (
                    <span style={{ color: 'var(--text)' }}>
                        {buckets[hovered].label}: {buckets[hovered].games} games · claimed{' '}
                        {Math.round(buckets[hovered].claimed * 100)}% · right{' '}
                        {Math.round(buckets[hovered].realised * 100)}%
                    </span>
                ) : (
                    <span>Bar short of the tick = the model oversold that band.</span>
                )}
            </div>
        </div>
    );
}
