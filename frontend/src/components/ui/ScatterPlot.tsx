import { useMemo, useState } from 'react';

export interface ScatterPoint {
    id: number;
    label: string;
    x: number;
    y: number;
    /** Team colour, or --accent where the team is unknown. Identity only, never magnitude. */
    colour: string;
    /** Drawn beside the dot when the plot is small enough to label every point. */
    shortLabel?: string;
}

interface ScatterPlotProps {
    points: ScatterPoint[];
    xLabel: string;
    yLabel: string;
    /** Flip y when lower is better, so up and right always mean better. */
    invertY?: boolean;
    formatX: (value: number) => string;
    formatY: (value: number) => string;
    /** One plain sentence on how to read the plot, shown when nothing is hovered. */
    caption: string;
    empty?: string;
}

const VIEW_W = 820;
const VIEW_H = 460;
const PAD = { top: 16, right: 18, bottom: 44, left: 86 };
const TICKS = 4;
const DOT_R = 5;
// Beyond this many points the labels collide into noise, so it falls back to hover only.
const LABEL_LIMIT = 40;

const PLOT_W = VIEW_W - PAD.left - PAD.right;
const PLOT_H = VIEW_H - PAD.top - PAD.bottom;

const tickText = {
    fontSize: 10,
    fill: 'var(--text-3)',
} as const;

function domain(values: number[]): [number, number] {
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min === max) return [min - 1, max + 1];
    const pad = (max - min) * 0.06;
    return [min - pad, max + pad];
}

function median(values: number[]): number {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

interface PlacedLabel {
    id: number;
    text: string;
    x: number;
    y: number;
    anchor: 'start' | 'end';
}

const LABEL_CHAR_W = 6.2;
const LABEL_H = 12;

// Right of the dot, else left, else dropped (still on hover): a greedy pass that stops
// neighbours like OKC and PHI printing on top of each other.
function placeLabels(points: { id: number; text: string; cx: number; cy: number }[]): PlacedLabel[] {
    const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const placed: PlacedLabel[] = [];
    const clashes = (box: typeof boxes[number]) =>
        boxes.some(b => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0);

    for (const point of points) {
        const width = point.text.length * LABEL_CHAR_W;
        const y0 = point.cy - LABEL_H / 2;
        const right = { x0: point.cx + DOT_R + 3, x1: point.cx + DOT_R + 3 + width, y0, y1: y0 + LABEL_H };
        const left = { x0: point.cx - DOT_R - 3 - width, x1: point.cx - DOT_R - 3, y0, y1: y0 + LABEL_H };
        const box = !clashes(right) ? right : !clashes(left) ? left : null;
        if (!box) continue;
        boxes.push(box);
        placed.push({ id: point.id, text: point.text, x: box === right ? box.x0 : box.x1, y: point.cy, anchor: box === right ? 'start' : 'end' });
    }
    return placed;
}

function ticksOf([min, max]: [number, number]): number[] {
    return Array.from({ length: TICKS + 1 }, (_, i) => min + ((max - min) * i) / TICKS);
}

export function ScatterPlot({
    points, xLabel, yLabel, invertY = false, formatX, formatY, caption, empty = 'Nothing to plot.',
}: ScatterPlotProps) {
    const [hovered, setHovered] = useState<number | null>(null);

    const scales = useMemo(() => {
        if (points.length === 0) return null;
        const xs = points.map(p => p.x);
        const ys = points.map(p => p.y);
        const xDomain = domain(xs);
        const yDomain = domain(ys);

        const toX = (value: number) =>
            PAD.left + ((value - xDomain[0]) / (xDomain[1] - xDomain[0])) * PLOT_W;
        // SVG y grows downward, so the default already puts high values up; inverting
        // means dropping that flip.
        const toY = (value: number) => {
            const t = (value - yDomain[0]) / (yDomain[1] - yDomain[0]);
            return PAD.top + (invertY ? t : 1 - t) * PLOT_H;
        };

        return { xDomain, yDomain, toX, toY, xMedian: median(xs), yMedian: median(ys) };
    }, [points, invertY]);

    if (!scales) {
        return <div style={{ fontSize: 13, color: 'var(--text-3)' }}>{empty}</div>;
    }

    const { xDomain, yDomain, toX, toY, xMedian, yMedian } = scales;
    const labels = points.length <= LABEL_LIMIT
        ? placeLabels(points.map(p => ({ id: p.id, text: p.shortLabel ?? p.label, cx: toX(p.x), cy: toY(p.y) })))
        : [];
    const active = hovered === null ? null : points.find(p => p.id === hovered) ?? null;

    return (
        <div>
            <svg
                viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
                style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
                role="img"
                aria-label={`${yLabel} against ${xLabel}`}
            >
                {ticksOf(yDomain).map(value => (
                    <g key={`y-${value}`}>
                        <line
                            x1={PAD.left} x2={PAD.left + PLOT_W}
                            y1={toY(value)} y2={toY(value)}
                            stroke="var(--rule)" strokeWidth={1}
                        />
                        <text x={PAD.left - 12} y={toY(value)} textAnchor="end" dominantBaseline="middle" style={tickText}>
                            {formatY(value)}
                        </text>
                    </g>
                ))}

                {ticksOf(xDomain).map(value => (
                    <g key={`x-${value}`}>
                        <line
                            x1={toX(value)} x2={toX(value)}
                            y1={PAD.top} y2={PAD.top + PLOT_H}
                            stroke="var(--rule)" strokeWidth={1}
                        />
                        <text x={toX(value)} y={PAD.top + PLOT_H + 16} textAnchor="middle" style={tickText}>
                            {formatX(value)}
                        </text>
                    </g>
                ))}

                {/* League medians: what makes a quadrant reading mean anything. */}
                <line
                    x1={toX(xMedian)} x2={toX(xMedian)} y1={PAD.top} y2={PAD.top + PLOT_H}
                    stroke="var(--text-3)" strokeWidth={1} strokeDasharray="3 4" opacity={0.5}
                />
                <line
                    x1={PAD.left} x2={PAD.left + PLOT_W} y1={toY(yMedian)} y2={toY(yMedian)}
                    stroke="var(--text-3)" strokeWidth={1} strokeDasharray="3 4" opacity={0.5}
                />

                {points.map(point => {
                    const dimmed = hovered !== null && hovered !== point.id;
                    return (
                        <circle
                            key={point.id}
                            cx={toX(point.x)}
                            cy={toY(point.y)}
                            r={hovered === point.id ? DOT_R + 2 : DOT_R}
                            fill={point.colour}
                            // Surface ring, so overlapping dots stay countable.
                            stroke="var(--bg)"
                            strokeWidth={1.5}
                            opacity={dimmed ? 0.55 : 1}
                            style={{ transition: 'opacity 120ms, r 120ms', cursor: 'pointer' }}
                            onMouseEnter={() => setHovered(point.id)}
                            onMouseLeave={() => setHovered(null)}
                        >
                            <title>{point.label}</title>
                        </circle>
                    );
                })}

                {labels.map(label => (
                    <text
                        key={`label-${label.id}`}
                        x={label.x}
                        y={label.y}
                        textAnchor={label.anchor}
                        dominantBaseline="middle"
                        fontSize={11}
                        fill="var(--text-2)"
                        opacity={hovered !== null && hovered !== label.id ? 0.4 : 1}
                        style={{ pointerEvents: 'none' }}
                    >
                        {label.text}
                    </text>
                ))}

                <text
                    x={PAD.left + PLOT_W / 2} y={VIEW_H - 6}
                    textAnchor="middle" style={tickText}
                >
                    {xLabel}
                </text>
                <text
                    x={0} y={0} textAnchor="middle" style={tickText}
                    transform={`translate(16, ${PAD.top + PLOT_H / 2}) rotate(-90)`}
                >
                    {`${yLabel}${invertY ? ' (inverted, better is up)' : ''}`}
                </text>
            </svg>

            <div style={{ marginTop: 12, minHeight: 18, fontSize: 12, color: 'var(--text-2)' }}>
                {active ? (
                    <span style={{ color: 'var(--text)' }}>
                        {active.label} · {xLabel} {formatX(active.x)} · {yLabel} {formatY(active.y)}
                    </span>
                ) : (
                    <span>{caption}</span>
                )}
            </div>
        </div>
    );
}
