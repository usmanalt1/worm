import { useState, type ReactNode } from 'react';
import { useTeamPair, type TeamColours } from '../../context/TeamColoursProvider';
import { usePredictionHistory } from '../../context/predictionHistoryContext';
import {
    usePredictionExplanation,
    type ExplanationFeature,
    type ExplanationGroup,
    type PredictionExplanation,
} from '../../hooks/usePredictionExplanation';
import classes from './PredictionExplainer.module.css';

const COIN_FLIP = 0.5;
const TICK_STEP = 10;
const MIN_SPAN = 20;
// Smaller factors stay in the chart but are left out of the summary sentence.
const NOTABLE_POINTS = 1;

const STRATEGY_NAMES: Record<string, string> = {
    logistic_regression: 'Logistic regression',
    random_forest: 'Random forest',
};

interface Domain { lo: number; hi: number }

function domainFor(explanation: PredictionExplanation): Domain {
    const values = [COIN_FLIP, explanation.baseline, ...explanation.groups.map(g => g.after)].map(p => p * 100);
    let lo = Math.floor(Math.min(...values) / TICK_STEP) * TICK_STEP;
    let hi = Math.ceil(Math.max(...values) / TICK_STEP) * TICK_STEP;
    while (hi - lo < MIN_SPAN) {
        if (hi < 100) hi += TICK_STEP;
        if (hi - lo < MIN_SPAN && lo > 0) lo -= TICK_STEP;
    }
    return { lo, hi };
}

function ticksFor({ lo, hi }: Domain): number[] {
    const ticks = [];
    for (let tick = lo; tick <= hi; tick += TICK_STEP) ticks.push(tick);
    return ticks;
}

const position = (probability: number, { lo, hi }: Domain) => `${((probability * 100 - lo) / (hi - lo)) * 100}%`;

/** Points towards whichever team they favour, e.g. "PHI +2.9"; no team when it rounds to zero. */
function teamPoints(points: number, home: TeamColours, away: TeamColours): string {
    const shown = Math.abs(points).toFixed(1);
    if (Number(shown) === 0) return '0.0';
    return `${points >= 0 ? home.abbr : away.abbr} +${shown}`;
}

/** A home-minus-away value as which side is ahead and by how much; Even when it rounds to zero. */
function formatEdge(value: number, kind: ExplanationFeature['kind'], homeLabel: string, awayLabel: string): string {
    const amount = kind === 'pct' ? Math.abs(value) * 100 : Math.abs(value);
    const decimals = kind === 'pct' || amount < 100 ? 1 : 0;
    const shown = Number(amount.toFixed(decimals));
    if (shown === 0) return 'Even';
    const text = shown.toLocaleString(undefined, { minimumFractionDigits: kind === 'pct' ? 1 : 0, maximumFractionDigits: decimals });
    return `${value > 0 ? homeLabel : awayLabel} +${text}${kind === 'pct' ? '%' : ''}`;
}

function listOf(names: string[]): string {
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
}

function summary(explanation: PredictionExplanation, home: TeamColours, away: TeamColours): string {
    const pickedHome = explanation.predicted_home_win;
    const factors = [
        { name: 'home court', points: (explanation.baseline - COIN_FLIP) * 100 },
        ...explanation.groups.map(g => ({ name: g.group.toLowerCase(), points: g.points })),
    ]
        .filter(f => Math.abs(f.points) >= NOTABLE_POINTS)
        .sort((a, b) => Math.abs(b.points) - Math.abs(a.points));
    const forPick = factors.filter(f => f.points > 0 === pickedHome).slice(0, 2).map(f => f.name);
    const against = factors.filter(f => f.points > 0 !== pickedHome).slice(0, 2).map(f => f.name);
    const picked = pickedHome ? home.name : away.name;
    const other = pickedHome ? away.name : home.name;

    if (forPick.length === 0) return `A close call for ${picked}, with no single factor worth a point or more.`;
    const lead = listOf(forPick);
    const opening = `${lead.charAt(0).toUpperCase()}${lead.slice(1)} ${forPick.length > 1 ? 'favour' : 'favours'} ${picked}`;
    return against.length > 0 ? `${opening}, outweighing ${listOf(against)} for ${other}.` : `${opening}.`;
}

function Axis({ domain }: { domain: Domain }) {
    return (
        <div aria-hidden className={`${classes.track} num`} style={{ position: 'relative', height: 16, fontSize: 11, color: 'var(--text-3)' }}>
            {ticksFor(domain).map(tick => (
                <span
                    key={tick}
                    style={{
                        position: 'absolute',
                        left: position(tick / 100, domain),
                        transform: tick === domain.lo ? 'none' : tick === domain.hi ? 'translateX(-100%)' : 'translateX(-50%)',
                        fontWeight: tick === 50 ? 600 : 400,
                    }}
                >
                    {tick === 50 ? '50/50' : `${tick}%`}
                </span>
            ))}
        </div>
    );
}

/** One row's strip: gridlines every 10%, the 50/50 line, and a dashed line at the final call. */
function Track({ children, domain, final }: { children?: ReactNode; domain: Domain; final: number }) {
    return (
        <span className={classes.track} style={{ position: 'relative', height: 28, display: 'block' }}>
            {ticksFor(domain).map(tick => (
                <span key={tick} aria-hidden className={classes.line} style={{ left: position(tick / 100, domain), borderLeft: '1px solid var(--rule)' }} />
            ))}
            <span aria-hidden className={classes.line} style={{ left: position(COIN_FLIP, domain), borderLeft: '1px solid var(--text-3)' }} />
            <span aria-hidden className={classes.line} style={{ left: position(final, domain), borderLeft: '1px dashed var(--text-2)' }} />
            {children}
        </span>
    );
}

function Bar({ from, to, colour, domain }: { from: number; to: number; colour: string; domain: Domain }) {
    const left = position(Math.min(from, to), domain);
    const right = position(Math.max(from, to), domain);
    return (
        <span
            style={{
                position: 'absolute', top: 6, height: 16, borderRadius: 3, background: colour,
                left, width: `max(3px, calc(${right} - ${left}))`,
            }}
        />
    );
}

interface GroupRowProps {
    group: ExplanationGroup;
    domain: Domain;
    final: number;
    home: TeamColours;
    away: TeamColours;
    open: boolean;
    onToggle: () => void;
}

function GroupRow({ group, domain, final, home, away, open, onToggle }: GroupRowProps) {
    return (
        <div>
            <button type="button" onClick={onToggle} aria-expanded={open} className={`${classes.toggle} ${classes.row}`}>
                <span className={classes.label} style={{ fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span aria-hidden style={{ color: 'var(--text-3)', fontSize: 10, width: 10 }}>{open ? '▾' : '▸'}</span>
                    {group.group}
                </span>
                <Track domain={domain} final={final}>
                    <Bar from={group.before} to={group.after} colour={group.points >= 0 ? home.colour : away.colour} domain={domain} />
                </Track>
                <span className={`${classes.points} num`}>{teamPoints(group.points, home, away)}</span>
            </button>
            {open && <FeatureTable features={group.features} home={home} away={away} />}
        </div>
    );
}

function FeatureTable({ features, home, away }: { features: ExplanationFeature[]; home: TeamColours; away: TeamColours }) {
    return (
        <div className={classes.detail}>
            <div className={`${classes.detailRow} label`} style={{ fontSize: 11, borderTop: 0 }}>
                <span className={classes.stat}>Stat</span>
                <span className={classes.edge}>This game</span>
                <span className={classes.typical}>Typical game</span>
                <span className={classes.detailPoints}>Points</span>
            </div>
            {features.map(feature => (
                <div key={feature.label} className={`${classes.detailRow} num`}>
                    <span className={classes.stat}>{feature.label}</span>
                    <span className={classes.edge}>{formatEdge(feature.value, feature.kind, home.abbr, away.abbr)}</span>
                    <span className={classes.typical}>{formatEdge(feature.typical, feature.kind, 'Home', 'Away')}</span>
                    <span className={classes.detailPoints}>{teamPoints(feature.points, home, away)}</span>
                </div>
            ))}
        </div>
    );
}

function LegendKey({ colour, label }: { colour: string; label: string }) {
    return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 14, height: 8, borderRadius: 2, background: colour }} />
            {label}
        </span>
    );
}

export function PredictionExplainer({ explanation }: { explanation: PredictionExplanation }) {
    const [openGroup, setOpenGroup] = useState<string | null>(explanation.groups[0]?.group ?? null);
    const { away, home } = useTeamPair(explanation.away_team_name, explanation.home_team_name);
    const domain = domainFor(explanation);
    const pickedHome = explanation.predicted_home_win;
    const picked = pickedHome ? home : away;
    const pickedPct = Math.round((pickedHome ? explanation.probability : 1 - explanation.probability) * 100);
    const homeCourt = (explanation.baseline - COIN_FLIP) * 100;

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 24, flexWrap: 'wrap' }}>
                <div>
                    <div className="label" style={{ marginBottom: 8 }}>{picked.name} win chance</div>
                    <div className="num" style={{ fontFamily: 'var(--serif)', fontWeight: 600, fontSize: 48, lineHeight: 1 }}>{pickedPct}%</div>
                </div>
                <p style={{ flex: '1 1 260px', margin: '0 0 4px', fontFamily: 'var(--serif)', fontSize: 17, lineHeight: 1.4, color: 'var(--text-2)' }}>
                    {summary(explanation, home, away)}
                </p>
            </div>

            <div className={classes.chart}>
                <div className={classes.head}>
                    <span className={`${classes.label} label`}>From 50/50</span>
                    <Axis domain={domain} />
                    <span className={`${classes.points} label`}>Points</span>
                </div>

                <div className={classes.row}>
                    <span className={classes.label} style={{ paddingLeft: 16, color: 'var(--text-2)' }}>Home court</span>
                    <Track domain={domain} final={explanation.probability}>
                        <Bar from={COIN_FLIP} to={explanation.baseline} colour={homeCourt >= 0 ? home.colour : away.colour} domain={domain} />
                    </Track>
                    <span className={`${classes.points} num`} style={{ fontWeight: 400, color: 'var(--text-2)' }}>
                        {teamPoints(homeCourt, home, away)}
                    </span>
                </div>

                {explanation.groups.map(group => (
                    <GroupRow
                        key={group.group}
                        group={group}
                        domain={domain}
                        final={explanation.probability}
                        home={home}
                        away={away}
                        open={openGroup === group.group}
                        onToggle={() => setOpenGroup(openGroup === group.group ? null : group.group)}
                    />
                ))}

                <div className={classes.total}>
                    <span className={classes.label} style={{ fontWeight: 700, paddingLeft: 16 }}>Model's call</span>
                    <Track domain={domain} final={explanation.probability}>
                        <span
                            style={{
                                position: 'absolute', top: 4, left: position(explanation.probability, domain), width: 20, height: 20,
                                borderRadius: '50%', background: picked.colour, boxShadow: '0 0 0 2px var(--bg)', transform: 'translateX(-50%)',
                            }}
                        />
                    </Track>
                    <span className={`${classes.points} num`} style={{ fontWeight: 700 }}>{picked.abbr} {pickedPct}%</span>
                </div>
            </div>

            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-2)' }}>
                <LegendKey colour={home.colour} label={`Towards ${home.name}`} />
                <LegendKey colour={away.colour} label={`Towards ${away.name}`} />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 0, height: 12, borderLeft: '1px dashed var(--text-2)' }} />
                    Final call
                </span>
            </div>

            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--text-3)', borderTop: '1px solid var(--rule)', paddingTop: 12 }}>
                {STRATEGY_NAMES[explanation.strategy] ?? explanation.strategy} model. Every game starts at 50/50, and
                each row moves the chance for {home.name} by that many percentage points, biggest first. Whoever ends
                on their side of the 50/50 line is the pick. A stat counts for whichever side it beats the typical game
                for, so an edge smaller than usual can still lean the other way. This shows what the model weighs, not
                what will decide the game.
            </p>
        </div>
    );
}

const stateText = { fontSize: 14, color: 'var(--text-3)' } as const;

/** The stored explanation for one game under the strategy the site is showing. */
export function ModelCall({ gameId }: { gameId: string | null }) {
    const { strategy, loading: historyLoading } = usePredictionHistory();
    const { explanation, loading, error } = usePredictionExplanation(strategy, gameId);

    if (loading || historyLoading) return <p style={stateText}>Loading the model's reasoning…</p>;
    if (error) return <p style={stateText}>Couldn't load the model's reasoning.</p>;
    if (!explanation) return <p style={stateText}>No breakdown stored for this game. Breakdowns are saved with each prediction, so games predicted before they were added have none.</p>;
    return <PredictionExplainer key={explanation.game_id} explanation={explanation} />;
}
