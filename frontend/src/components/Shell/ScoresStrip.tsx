import { useMemo, useState } from 'react';
import { usePredictionHistory } from '../../context/predictionHistoryContext';
import { useTeamResolver } from '../../context/TeamColoursProvider';
import { useLatestGames, type LatestGame } from '../../hooks/useLatestGames';
import { useLiveScores } from '../../hooks/useLiveScores';
import { useStatsSeason } from '../../hooks/useStatsSeason';
import { nextSlate, parseAwayTeam, shortDate, todayIso } from '../../utils/predictions';
import type { Prediction } from '../../types/predictions';
import { BoxScore } from './BoxScore';
import { LiveGames } from './LiveGames';
import { PredictionModal } from './PredictionModal';
import classes from './ScoresStrip.module.css';

function latestDay(games: LatestGame[]): LatestGame[] {
    const latest = games.reduce<string | null>((max, game) => {
        const day = game.game_date.slice(0, 10);
        return max === null || day > max ? day : max;
    }, null);
    return latest ? games.filter((game) => game.game_date.slice(0, 10) === latest) : [];
}

export function ScoresStrip() {
    const { graded, upcoming, loading: predictionsLoading } = usePredictionHistory();
    const season = useStatsSeason();
    const { games, loading: gamesLoading } = useLatestGames(season);
    const liveScores = useLiveScores();
    const [openGameId, setOpenGameId] = useState<string | null>(null);
    const [openPick, setOpenPick] = useState<Prediction | null>(null);
    const resolveTeam = useTeamResolver();
    const abbr = (name: string) => resolveTeam(name)?.abbr ?? name;

    const finals = useMemo(() => latestDay(games), [games]);
    const callsById = useMemo(() => new Map(graded.map((game) => [game.game_id, game])), [graded]);
    const picksById = useMemo(() => new Map(upcoming.map((game) => [game.game_id, game])), [upcoming]);
    // Once the nightly pipeline loads a game, its box-score version replaces the live one.
    const loadedIds = new Set(games.map((game) => game.game_id));
    const started = liveScores.filter((game) => !loadedIds.has(game.game_id));
    const inProgress = started.filter((game) => !game.is_final);
    const justFinished = started.filter((game) => game.is_final);
    const startedIds = new Set(started.map((game) => game.game_id));
    const slate = nextSlate(upcoming).filter((game) => !startedIds.has(game.game_id));
    const slateDay = slate[0]?.game_date.slice(0, 10) ?? null;
    const loading = predictionsLoading || gamesLoading;

    if (!loading && finals.length === 0 && slate.length === 0 && started.length === 0) return null;

    return (
        <section aria-label="Scores and picks" className={classes.strip}>
            <div className={classes.inner}>
                {loading && <span className={classes.muted}>Loading games…</span>}

                <LiveGames label="Live" games={inProgress} picksById={picksById} onOpenPick={setOpenPick} />
                {justFinished.length > 0 && (
                    <LiveGames
                        label={`Final · ${shortDate(justFinished[0].game_date)}`}
                        games={justFinished}
                        picksById={picksById}
                        onOpenPick={setOpenPick}
                    />
                )}

                {finals.length > 0 && (
                    <>
                        <span className={classes.muted}>Final · {shortDate(finals[0].game_date)}</span>
                        {finals.map((game) => {
                            const homeWon = game.home_pts > game.away_pts;
                            const call = game.game_id ? callsById.get(game.game_id) : undefined;
                            const correct = call ? call.predicted_home_win === call.actual_home_win : null;
                            return (
                                <button
                                    key={game.game_id ?? `${game.away_team_name}-${game.home_team_name}`}
                                    type="button"
                                    className={classes.final}
                                    onClick={() => game.game_id && setOpenGameId(game.game_id)}
                                    disabled={!game.game_id}
                                    title={game.game_id ? 'Open box score' : undefined}
                                >
                                    <span className={homeWon ? classes.loser : classes.winner}>
                                        {abbr(game.away_team_name)} {game.away_pts}
                                    </span>
                                    <span className={homeWon ? classes.winner : classes.loser}>
                                        {abbr(game.home_team_name)} {game.home_pts}
                                    </span>
                                    {correct !== null && (
                                        <span
                                            role="img"
                                            aria-label={correct ? 'Model called it' : 'Model missed'}
                                            title={correct ? 'Model called it' : 'Model missed'}
                                            className={correct ? classes.hit : classes.miss}
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </>
                )}

                {slateDay && slate.length > 0 && (
                    <>
                        {finals.length > 0 && <span className={classes.divider} aria-hidden />}
                        <span className={classes.muted}>{slateDay === todayIso() ? 'Tonight' : shortDate(slateDay)}</span>
                        {slate.map((game) => {
                            const away = abbr(parseAwayTeam(game.matchup, game.home_team_name));
                            const home = abbr(game.home_team_name);
                            const homeFavoured = game.home_win_probability >= 0.5;
                            const pct = Math.round(Math.max(game.home_win_probability, 1 - game.home_win_probability) * 100);
                            return (
                                <button
                                    key={game.game_id}
                                    type="button"
                                    className={classes.pick}
                                    onClick={() => setOpenPick(game)}
                                    title="Why the model picked this"
                                >
                                    {away} @ {home}
                                    <span className={classes.muted}>{homeFavoured ? home : away} {pct}%</span>
                                </button>
                            );
                        })}
                    </>
                )}
            </div>
            <BoxScore gameId={openGameId} onClose={() => setOpenGameId(null)} />
            <PredictionModal game={openPick} onClose={() => setOpenPick(null)} />
        </section>
    );
}
