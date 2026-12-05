import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

export interface LatestGame {
    game_id: string | null;
    game_date: string;
    home_team_name: string;
    away_team_name: string;
    home_pts: number;
    away_pts: number;
}

interface Loaded {
    key: string;
    games: LatestGame[];
}

/** Final scores from the most recent game days of a season. */
export function useLatestGames(season: string | null, seasonType = 'regular') {
    const key = `${season}/${seasonType}`;
    const [loaded, setLoaded] = useState<Loaded | null>(null);

    useEffect(() => {
        if (!season) return;
        let cancelled = false;

        apiFetch(`/api/nba/db/get_latest_games/season=${season}/season_type=${seasonType}`)
            .then(r => r.json())
            .then((data: LatestGame[]) => {
                if (!cancelled) setLoaded({ key, games: Array.isArray(data) ? data : [] });
            })
            .catch(() => { if (!cancelled) setLoaded({ key, games: [] }); });

        return () => { cancelled = true; };
    }, [key, season, seasonType]);

    // Derived rather than set in the effect, so a stale season's games never show as settled.
    const current = loaded?.key === key ? loaded.games : [];
    return { games: current, loading: season !== null && loaded?.key !== key };
}
