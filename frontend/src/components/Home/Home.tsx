import { useMemo } from 'react';
import { usePredictionHistory } from '../../context/predictionHistoryContext';
import { useLatestPlayerBoxScores } from '../../hooks/useLatestPlayerBoxScores';
import { useStatsSeason } from '../../hooks/useStatsSeason';
import { computeModelStats } from '../../utils/modelStats';
import { lastSlate, nextSlate } from '../../utils/predictions';
import { AccuracyChart } from '../ui/AccuracyChart';
import { StatCard } from '../ui/StatCard';
import { HomeFindings } from './HomeFindings';
import { HomeSlate } from './HomeSlate';
import { HomeStandouts } from './HomeStandouts';
import { HomeTable } from './HomeTable';

const pct = (rate: number | null) => (rate === null ? '—' : `${(rate * 100).toFixed(1)}%`);
const SEASON_TYPE_LABEL: Record<string, string> = { regular: 'regular-season', playoffs: 'playoff', preseason: 'preseason' };

export function Home() {
    const { strategy, gradedSeasonType, upcoming, graded, loading } = usePredictionHistory();
    const stats = useMemo(() => computeModelStats(graded), [graded]);
    const statsSeason = useStatsSeason();
    const tonight = useMemo(() => nextSlate(upcoming), [upcoming]);
    const lastNight = useMemo(() => lastSlate(graded), [graded]);
    const standouts = useLatestPlayerBoxScores();

    const modelName = strategy ? strategy.replace(/_/g, ' ') : 'The model';
    const streak = stats.currentStreak;

    return (
        <>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 48, marginBottom: 'var(--section-gap)' }}>
                <article style={{ flex: '999 1 620px', minWidth: 0 }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--accent)', marginBottom: 8 }}>How the model is doing</p>
                    <h1 style={{ margin: 0 }}>The season so far</h1>
                    <p style={{ fontFamily: 'var(--serif)', fontSize: 19, lineHeight: 1.45, color: 'var(--text-2)', margin: '12px 0 24px', maxWidth: 680 }}>
                        {stats.games > 0
                            ? `${modelName[0].toUpperCase()}${modelName.slice(1)} has called ${stats.hits} of ${stats.games} ${SEASON_TYPE_LABEL[gradedSeasonType ?? ''] ?? ''} games right. Its best run is ${stats.bestStreak} in a row.`
                            : loading ? 'Loading the record…' : 'No graded games yet. Results appear here once the first predictions are played.'}
                    </p>

                    {stats.games > 0 && (
                        <>
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 20, marginBottom: 28 }}>
                                <StatCard hero tone="brand" label="Season accuracy" value={pct(stats.accuracy)} note={`${stats.hits} right · ${stats.misses} wrong`} />
                                <StatCard hero label="Last 20 games" value={pct(stats.rollingAccuracy(20))} note="Recent form" />
                                <StatCard
                                    hero
                                    label={streak?.hit ? 'Current run' : 'Current slump'}
                                    value={streak ? String(streak.length) : '—'}
                                    tone={streak?.hit ? 'default' : 'lose'}
                                    note={streak?.hit ? 'Correct in a row' : 'Missed in a row'}
                                />
                            </div>
                            <AccuracyChart graded={stats.graded} />
                        </>
                    )}
                </article>

                <aside className="scroll-y home-aside" style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 32, alignSelf: 'flex-start' }}>
                    <HomeSlate tonight={tonight} lastNight={lastNight} loading={loading} />
                    <HomeStandouts players={standouts} />
                </aside>
            </div>

            {stats.games > 0 && <HomeFindings stats={stats} />}
            <HomeTable season={statsSeason} />
        </>
    );
}
