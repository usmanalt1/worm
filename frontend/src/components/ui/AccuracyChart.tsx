import { useMemo, useState, type MouseEvent } from 'react';
import type { GradedPrediction } from '../../utils/modelStats';
import { shortDate } from '../../utils/predictions';

interface AccuracyChartProps {
    graded: GradedPrediction[];
    /** Games in each rolling window; defaults to about a 25th of the games, 20 to 50. */
    window?: number;
    /** viewBox width; match it roughly to the rendered width so text stays near 12px. */
    width?: number;
}

const VIEW_H = 280;
const PAD = { top: 16, right: 16, bottom: 30, left: 44 };
const PLOT_H = VIEW_H - PAD.top - PAD.bottom;
// Fixed rather than fitted, so a quiet stretch doesn't look like a collapse.
const Y_MIN = 0.3;
const Y_MAX = 1;
const Y_TICKS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];

interface Point {
    date: string;
    rate: number;
}

function rollingPoints(graded: GradedPrediction[], window: number): Point[] {
    const ordered = [...graded].sort((a, b) => a.game_date.localeCompare(b.game_date));
    const points: Point[] = [];
    let hits = 0;
    ordered.forEach((game, index) => {
        hits += game.hit ? 1 : 0;
        if (index >= window) hits -= ordered[index - window].hit ? 1 : 0;
        if (index >= window - 1) points.push({ date: game.game_date, rate: hits / window });
    });
    return points;
}

const y = (rate: number) => PAD.top + (1 - (rate - Y_MIN) / (Y_MAX - Y_MIN)) * PLOT_H;

export function AccuracyChart({ graded, window: windowProp, width = 760 }: AccuracyChartProps) {
    const window = windowProp ?? Math.min(50, Math.max(20, Math.round(graded.length / 125) * 5));
    const plotW = width - PAD.left - PAD.right;
    const points = useMemo(() => rollingPoints(graded, window), [graded, window]);
    const [hovered, setHovered] = useState<number | null>(null);

    if (points.length < 2) {
        return <p style={{ fontSize: 14, color: 'var(--text-3)' }}>Needs {window + 1} graded games before there's a line to draw.</p>;
    }

    const season = graded.filter((game) => game.hit).length / graded.length;
    const x = (index: number) => PAD.left + (index / (points.length - 1)) * plotW;
    const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${x(index).toFixed(1)} ${y(point.rate).toFixed(1)}`).join(' ');
    const last = points[points.length - 1];
    const active = hovered === null ? null : points[hovered];
    const xLabels = [0, Math.floor((points.length - 1) / 2), points.length - 1];

    function handleMove(event: MouseEvent<SVGSVGElement>) {
        const box = event.currentTarget.getBoundingClientRect();
        const viewX = ((event.clientX - box.left) / box.width) * width;
        const index = Math.round(((viewX - PAD.left) / plotW) * (points.length - 1));
        setHovered(Math.min(points.length - 1, Math.max(0, index)));
    }

    return (
        <figure style={{ margin: 0 }}>
            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 13, color: 'var(--text-2)', marginBottom: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 18, height: 3, background: 'var(--accent)' }} />
                    Last {window} games
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 18, borderTop: '1px solid var(--accent)', opacity: 0.5 }} />
                    Season average {(season * 100).toFixed(1)}%
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 18, borderTop: '2px dashed var(--text-3)' }} />
                    Coin flip
                </span>
            </div>

            <svg
                viewBox={`0 0 ${width} ${VIEW_H}`}
                style={{ width: '100%', height: 'auto', display: 'block' }}
                role="img"
                aria-label={`Rolling ${window}-game accuracy, currently ${Math.round(last.rate * 100)}%, season ${Math.round(season * 100)}%`}
                onMouseMove={handleMove}
                onMouseLeave={() => setHovered(null)}
            >
                {Y_TICKS.map((tick) => (
                    <g key={tick}>
                        <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--rule)" />
                        <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize={12} fill="var(--text-3)">
                            {Math.round(tick * 100)}%
                        </text>
                    </g>
                ))}
                <line x1={PAD.left} x2={width - PAD.right} y1={y(0.5)} y2={y(0.5)} stroke="var(--text-3)" strokeWidth={1.5} strokeDasharray="6 5" />
                <line x1={PAD.left} x2={width - PAD.right} y1={y(season)} y2={y(season)} stroke="var(--accent)" strokeOpacity={0.35} />

                {xLabels.map((index) => (
                    <text
                        key={index}
                        x={x(index)}
                        y={VIEW_H - 8}
                        fontSize={12}
                        fill="var(--text-3)"
                        textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
                    >
                        {shortDate(points[index].date)}
                    </text>
                ))}

                <path d={path} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinejoin="round" />
                <circle cx={x(points.length - 1)} cy={y(last.rate)} r={5} fill="var(--accent)" />
                {active && hovered !== null && (
                    <g>
                        <line x1={x(hovered)} x2={x(hovered)} y1={PAD.top} y2={PAD.top + PLOT_H} stroke="var(--rule-strong)" strokeOpacity={0.4} />
                        <circle cx={x(hovered)} cy={y(active.rate)} r={5} fill="var(--bg)" stroke="var(--accent)" strokeWidth={2.5} />
                    </g>
                )}
            </svg>

            <figcaption className="num" style={{ fontSize: 13, color: 'var(--text-3)', marginTop: 6, minHeight: 20 }}>
                {active
                    ? `${shortDate(active.date)} · ${Math.round(active.rate * 100)}% of the previous ${window} games right`
                    : `Each point is the share of the previous ${window} graded games the model called right.`}
            </figcaption>
        </figure>
    );
}
