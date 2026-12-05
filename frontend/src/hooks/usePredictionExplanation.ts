import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

export interface ExplanationFeature {
    label: string;
    kind: 'pct' | 'number';
    /** Home minus away. */
    value: number;
    /** The training average of value, which points are measured from. */
    typical: number;
    points: number;
}

export interface ExplanationGroup {
    group: string;
    /** Home win probability before and after this group, walking from the baseline. */
    before: number;
    after: number;
    points: number;
    features: ExplanationFeature[];
}

export interface PredictionExplanation {
    game_id: string;
    game_date: string | null;
    home_team_name: string | null;
    away_team_name: string | null;
    home_win_probability: number;
    predicted_home_win: boolean;
    predicted_at: string;
    strategy: string;
    space: 'log_odds' | 'probability';
    /** Home win probability for a typical game. */
    baseline: number;
    probability: number;
    groups: ExplanationGroup[];
}

interface ExplanationState {
    explanation: PredictionExplanation | null;
    loading: boolean;
    error: boolean;
}

interface Loaded {
    url: string;
    explanation: PredictionExplanation | null;
    error: boolean;
}

export function usePredictionExplanation(strategy: string | null, gameId: string | null): ExplanationState {
    const url = strategy && gameId ? `/api/nba/model/prediction_explanation/${strategy}/${gameId}` : null;
    const [loaded, setLoaded] = useState<Loaded | null>(null);

    useEffect(() => {
        if (!url) return;

        let cancelled = false;
        apiFetch(url)
            .then(r => r.json())
            .then(data => { if (!cancelled) setLoaded({ url, explanation: data.explanation ?? null, error: !!data.error }); })
            .catch(() => { if (!cancelled) setLoaded({ url, explanation: null, error: true }); });

        return () => { cancelled = true; };
    }, [url]);

    if (!url) return { explanation: null, loading: false, error: false };
    // a result for a previous game counts as still loading this one
    if (loaded?.url !== url) return { explanation: null, loading: true, error: false };
    return { explanation: loaded.explanation, loading: false, error: loaded.error };
}
