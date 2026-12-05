import { useEffect, useMemo, useState } from 'react';
import { Select, Button } from "@mantine/core";
import 'mantine-datatable/styles.layer.css';
import { PredictionsTable } from './PredictionsTable';
import { WinsComparison } from './WinsComparison';
import { AccuracyChart } from '../ui/AccuracyChart';
import { PageHero } from '../ui/PageHero';
import { SectionHeader } from '../ui/SectionHeader';
import { StatCard } from '../ui/StatCard';
import { computeModelStats } from '../../utils/modelStats';
import type { LastRun, TrainResponse } from '../../types/predictions';
import { useSearchParams } from 'react-router-dom';
import { handleSearchParams } from '../Helper/HandleSearchParams';
import { apiFetch } from '../../lib/api';


export function Predictions() {

    const [models, setModels] = useState<{ model_name: string }[]>([]);
    const [seasons, setSeasons] = useState([]);
    const [buttonActive, setButtonActive] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const [result, setResult] = useState<TrainResponse | null>(null);
    const [published, setPublished] = useState<LastRun | null>(null);

    const selectedModel = searchParams.get('model');
    const selectedSeason = searchParams.get('season');
    const selectedSeasonType = searchParams.get('season_type');
    const selectedMode = searchParams.get('mode') ?? 'backtest';

    useEffect(() => {
        apiFetch("/api/nba/model/get_ml_models")
            .then(r => r.json())
            .then(data => setModels(data.models ?? []));
    }, []);

    useEffect(() => {
        apiFetch("/api/nba/db/list_all_seasons")
            .then(r => r.json())
            .then(setSeasons);
    }, []);

    useEffect(() => {
        apiFetch("/api/nba/model/get_last_run")
            .then(r => r.json())
            .then(data => setPublished(data.success ? data : null));
    }, []);

    // One effect owns `result`: the reads must stay sequential, or a published run can
    // land on top of a user run already fetched.
    useEffect(() => {
        if (!selectedModel || !selectedSeason || !selectedSeasonType) return;
        let cancelled = false;

        async function load() {
            const mine = await apiFetch(
                `/api/nba/model/get_user_run/${selectedModel}/${selectedSeason}/${selectedSeasonType}?mode=${selectedMode}`,
            ).then(r => r.json()).catch(() => ({ success: false }));
            if (cancelled) return;
            if (mine.success) {
                setResult(mine);
                return;
            }

            // Showing the published run under other settings would mislabel its numbers.
            const showsPublished = published
                && published.strategy === selectedModel
                && published.season === selectedSeason
                && published.season_type === selectedSeasonType
                && (published.mode ?? 'backtest') === selectedMode;
            if (!showsPublished) {
                setResult(null);
                return;
            }

            const run = await apiFetch(
                `/api/nba/model/get_ml_trained_models/${selectedModel}/${selectedSeason}/${selectedSeasonType}`,
            ).then(r => r.json()).catch(() => ({ success: false }));
            if (!cancelled) setResult(run.success ? run : null);
        }

        load();
        return () => { cancelled = true; };
    }, [selectedModel, selectedSeason, selectedSeasonType, selectedMode, published]);

    /** Open on your last run, or on the published one until you have made one. */
    useEffect(() => {
        if (selectedModel || selectedSeason || selectedSeasonType) return;

        async function seed() {
            const mine = await apiFetch("/api/nba/model/get_user_last_run").then(r => r.json());
            const run = mine.success
                ? mine
                : await apiFetch("/api/nba/model/get_last_run").then(r => r.json());
            if (!run.success) return;

            setSearchParams(prev => {
                prev.set('model', run.strategy);
                prev.set('season', run.season);
                prev.set('season_type', run.season_type);
                prev.set('mode', run.mode ?? 'backtest');
                return prev;
            });
        }

        seed();
    }, []);

    const modelOptions = models.map((p) => ({
        value: String(p.model_name),
        label: String(p.model_name),
    }));

    const seasonOptions = seasons.map((p: any) => ({
        value: String(p.season_name),
        label: String(p.season_name),
    }));

    const handleRunModel = async () => {
        if (!selectedModel || !selectedSeason || !selectedSeasonType) return;

        setButtonActive(true);
        try {
            const response = await apiFetch(`/api/nba/model/train/${selectedModel}/${selectedSeason}/${selectedSeasonType}?mode=${selectedMode}`);
            const data = await response.json();
            setResult(data);
        } finally {
            setButtonActive(false);
        }
    };

    const handleSearchParamsChange = (key: string, value: string | null) => {
        handleSearchParams(setSearchParams, key, value);
    };

    const stats = useMemo(() => computeModelStats(result?.predictions ?? []), [result]);
    const ran = Boolean(result && result.success);

    return <>
        <PageHero
            compact
            eyebrow={`Predictions · ${selectedMode === 'live' ? 'live season' : 'backtest'}`}
            title="Replay a season"
            blurb="Run a model over a season and see every game it would have called, graded against what actually happened."
        />

        <section style={{ marginBottom: 'var(--section-gap)' }}>
            <div
                role="group"
                aria-label="Run settings"
                style={{ display: 'flex', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', padding: '14px 0', borderTop: '1px solid var(--rule)', borderBottom: '1px solid var(--rule)' }}
            >
                <Select
                    style={{ flex: '1 1 160px' }}
                    label="Model"
                    placeholder="Pick a model"
                    data={modelOptions}
                    value={selectedModel}
                    onChange={(value) => handleSearchParamsChange('model', value)}
                    searchable
                />
                <Select
                    style={{ flex: '1 1 140px' }}
                    label="Season"
                    placeholder="Pick a season"
                    data={seasonOptions}
                    value={selectedSeason}
                    onChange={(value) => handleSearchParamsChange('season', value)}
                    searchable
                />
                <Select
                    style={{ flex: '1 1 140px' }}
                    label="Games"
                    placeholder="Pick a stage"
                    data={[
                        { value: "regular", label: "Regular season" },
                        { value: "playoffs", label: "Playoffs" },
                        { value: "preseason", label: "Preseason" },
                    ]}
                    value={selectedSeasonType}
                    onChange={(value) => handleSearchParamsChange('season_type', value)}
                />
                <Select
                    style={{ flex: '1 1 140px' }}
                    label="Mode"
                    data={[
                        { value: "backtest", label: "Backtest" },
                        { value: "live", label: "Live (in-season)" },
                    ]}
                    value={selectedMode}
                    onChange={(value) => handleSearchParamsChange('mode', value)}
                />
                <Button
                    onClick={handleRunModel}
                    loading={buttonActive}
                    disabled={!selectedModel || !selectedSeason || !selectedSeasonType}
                >
                    Run model
                </Button>
            </div>

            {result && !result.success && (
                <p role="alert" style={{ fontSize: 14, color: 'var(--bad)', marginTop: 12 }}>
                    {result.error ?? 'That run did not come back.'}
                </p>
            )}
            {!result && (
                <p style={{ fontSize: 14, color: 'var(--text-3)', marginTop: 12 }}>
                    Nothing run for these settings yet. Pick a model and a season, then run it.
                </p>
            )}
        </section>

        {ran && result?.metrics && (
            <section style={{ marginBottom: 'var(--section-gap)' }}>
                <SectionHeader title="Scorecard" subtitle="How the run scored on games it had not seen." />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 20 }}>
                    <StatCard
                        hero
                        tone="brand"
                        label="Accuracy"
                        value={`${(result.metrics.accuracy * 100).toFixed(1)}%`}
                        note={stats.games > 0 ? `${stats.hits} of ${stats.games} games` : 'Share of games called right'}
                    />
                    <StatCard hero label="AUC" value={result.metrics.auc.toFixed(3)} note="1.0 is perfect, 0.5 is a coin flip" />
                    <StatCard hero label="Log loss" value={result.metrics.log_loss.toFixed(3)} note="Lower is better; punishes confident misses" />
                    <StatCard hero label="Brier score" value={result.metrics.brier.toFixed(3)} note="Lower is better; squared error on the probabilities" />
                </div>
            </section>
        )}

        {ran && stats.games > 0 && (
            <>
                <section style={{ marginBottom: 'var(--section-gap)' }}>
                    <SectionHeader title="Accuracy through the season" subtitle="Where the run was sharp and where it struggled." />
                    <AccuracyChart graded={stats.graded} width={1180} />
                </section>

                <section style={{ marginBottom: 'var(--section-gap)' }}>
                    <SectionHeader title="Predicted wins against actual" subtitle="Each team's wins as the model called them, next to what really happened." />
                    <WinsComparison predictions={result?.predictions ?? []} />
                </section>
            </>
        )}

        {ran && (
            <section style={{ marginBottom: 'var(--section-gap)' }}>
                <SectionHeader title="Every call" subtitle="Sort by confidence to find the confident misses." />
                {result?.predictions && result.predictions.length > 0
                    ? <PredictionsTable records={result.predictions} />
                    : <p style={{ fontSize: 14, color: 'var(--text-3)' }}>No calls came back from this run.</p>}
            </section>
        )}
    </>
}
