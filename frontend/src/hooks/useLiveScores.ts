import { useEffect, useState } from 'react';
import { apiFetch, isAccessTokenExpired } from '../lib/api';

export interface LiveScore {
    game_id: string;
    game_date: string;
    is_final: boolean;
    status_text: string;
    home_team: string;
    away_team: string;
    home_pts: number;
    away_pts: number;
}

const LIVE_POLL_MS = 15_000;
const IDLE_POLL_MS = 60_000;
const STALE_MS = 5 * 60_000;

export function useLiveScores() {
    const [games, setGames] = useState<LiveScore[]>([]);

    useEffect(() => {
        let cancelled = false;
        let inFlight = false;
        let timer: number | undefined;
        let lastSuccess = Date.now();

        const poll = async () => {
            if (inFlight) return;
            window.clearTimeout(timer);
            if (document.hidden) return;

            // apiFetch signs the user out on an expired token, which a background poll must not do.
            const token = sessionStorage.getItem('access_token');
            if (!token || isAccessTokenExpired(token)) {
                setGames([]);
                return;
            }

            inFlight = true;
            let delay = IDLE_POLL_MS;
            try {
                const response = await apiFetch('/api/nba/live/scores');
                const data: LiveScore[] = await response.json();
                if (cancelled) return;
                lastSuccess = Date.now();
                setGames(data);
                if (data.some((game) => !game.is_final)) delay = LIVE_POLL_MS;
            } catch {
                if (!cancelled && Date.now() - lastSuccess > STALE_MS) setGames([]);
            } finally {
                inFlight = false;
                if (!cancelled) timer = window.setTimeout(poll, delay);
            }
        };

        poll();
        document.addEventListener('visibilitychange', poll);
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            document.removeEventListener('visibilitychange', poll);
        };
    }, []);

    return games;
}
