import type { Prediction } from '../types/predictions';

export function parseAwayTeam(matchup: string, homeTeam: string): string {
    return matchup.replace(`${homeTeam} vs `, '').trim();
}

export function dayOf(prediction: Prediction): string {
    return prediction.game_date.slice(0, 10);
}

export function todayIso(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}

// Parsed as local midnight; a bare "2026-12-04" is UTC and shows as Dec 3 west of London.
export function shortDate(isoDay: string, options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }): string {
    return new Date(`${isoDay.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, options);
}

/** Every graded game from the most recent day that has results. */
export function lastSlate(graded: Prediction[]): Prediction[] {
    const latest = graded.reduce<string | null>((max, row) => (max === null || dayOf(row) > max ? dayOf(row) : max), null);
    return latest ? graded.filter((row) => dayOf(row) === latest) : [];
}

/** Every unplayed game on the soonest day from today on. */
export function nextSlate(upcoming: Prediction[]): Prediction[] {
    const today = todayIso();
    const ahead = upcoming.filter((row) => dayOf(row) >= today);
    const first = ahead.reduce<string | null>((min, row) => (min === null || dayOf(row) < min ? dayOf(row) : min), null);
    return first ? ahead.filter((row) => dayOf(row) === first) : [];
}
