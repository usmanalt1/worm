import { useState } from 'react';
import type { GradedPrediction } from '../../utils/modelStats';
import { parseAwayTeam } from '../../utils/predictions';

interface FormStripProps {
    /** Oldest to newest. */
    form: GradedPrediction[];
}

const TRACK_HEIGHT = 48;
const MISS_HEIGHT = 17;

// Hits are full-height and misses stubs, so the run reads without relying on colour.
export function FormStrip({ form }: FormStripProps) {
    const [hovered, setHovered] = useState<number | null>(null);
    const active = hovered === null ? null : form[hovered];

    return (
        <div style={{ position: 'relative' }}>
            <div
                style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: 3,
                    height: TRACK_HEIGHT,
                    borderBottom: '1px solid var(--rule)',
                    paddingBottom: 2,
                }}
            >
                {form.map((prediction, index) => (
                    <div
                        key={prediction.game_id}
                        onMouseEnter={() => setHovered(index)}
                        onMouseLeave={() => setHovered(null)}
                        // Full-height hit target, so an 11px tick stays hoverable.
                        style={{
                            flex: '1 1 0',
                            minWidth: 5,
                            maxWidth: 14,
                            height: TRACK_HEIGHT,
                            display: 'flex',
                            alignItems: 'flex-end',
                            cursor: 'default',
                        }}
                    >
                        <div
                            style={{
                                width: '100%',
                                height: prediction.hit ? TRACK_HEIGHT - 8 : MISS_HEIGHT,
                                borderRadius: '2px 2px 0 0',
                                background: prediction.hit ? 'var(--good)' : 'var(--bad)',
                                opacity: hovered === null || hovered === index ? 1 : 0.4,
                                transition: 'opacity 120ms',
                            }}
                        />
                    </div>
                ))}
            </div>

            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginTop: 8,
                    fontSize: 11,
                    color: 'var(--text-2)',
                    minHeight: 16,
                }}
            >
                {active ? (
                    <span style={{ color: 'var(--text)' }}>
                        {new Date(active.game_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        {'  '}
                        {parseAwayTeam(active.matchup, active.home_team_name)} @ {active.home_team_name}
                        {'  ·  '}
                        {Math.round(active.confidence * 100)}% confident
                        {'  ·  '}
                        <span style={{ color: active.hit ? 'var(--good)' : 'var(--bad)' }}>
                            {active.hit ? 'Hit' : 'Miss'}
                        </span>
                    </span>
                ) : (
                    <span>Oldest</span>
                )}
                {!active && <span>Newest</span>}
            </div>
        </div>
    );
}
