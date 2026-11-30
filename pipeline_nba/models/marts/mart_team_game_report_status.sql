{% set fallback_hour_et = var('injury_report_cutoff_hour_et', 4) %}

WITH tips AS (
    SELECT game_id, MAX(game_time_et) AS tip_time_et
    FROM {{ ref('int_official_injury_report_players') }}
    GROUP BY game_id
),

-- An hour before tip, so any run, however late, sees what the backtest saw. With no tip
-- time known, 04:00 ET on game day: the nightly predicts then.
games AS (
    SELECT
        g.game_id,
        g.game_date,
        g.season,
        g.home_team_id,
        g.away_team_id,
        (CAST(g.game_date AS TIMESTAMP) + CAST(t.tip_time_et AS TIME)) AT TIME ZONE 'America/New_York' AS tip_at
    FROM {{ ref('dim_games') }} g
    LEFT JOIN tips t ON t.game_id = g.game_id
),

cutoffs AS (
    SELECT
        *,
        COALESCE(
            tip_at - INTERVAL '1 hour',
            (CAST(game_date AS TIMESTAMP) + INTERVAL '{{ fallback_hour_et }} hours') AT TIME ZONE 'America/New_York'
        ) AS cutoff_at
    FROM games
),

report_rows AS (
    SELECT r.*
    FROM {{ ref('int_official_injury_report_players') }} r
    INNER JOIN cutoffs c ON c.game_id = r.game_id
    WHERE r.report_at < c.cutoff_at
),

latest_report AS (
    SELECT game_id, MAX(report_at) AS report_at
    FROM report_rows
    GROUP BY game_id
),

team_on_report AS (
    SELECT r.game_id, r.team_id, BOOL_OR(r.is_not_submitted) AS is_not_submitted
    FROM report_rows r
    INNER JOIN latest_report l ON l.game_id = r.game_id AND l.report_at = r.report_at
    GROUP BY r.game_id, r.team_id
),

-- team_id 0 is the schedule's placeholder for an NBA Cup knockout game not yet decided.
team_games AS (
    SELECT game_id, game_date, season, tip_at, cutoff_at, home_team_id AS team_id FROM cutoffs WHERE home_team_id <> 0
    UNION ALL
    SELECT game_id, game_date, season, tip_at, cutoff_at, away_team_id FROM cutoffs WHERE away_team_id <> 0
)

SELECT
    tg.game_id,
    tg.game_date,
    tg.season,
    tg.team_id,
    tg.tip_at,
    tg.cutoff_at,
    l.report_at,
    -- A team missing from a report that lists its game filed with nobody on it.
    CASE
        WHEN l.report_at IS NULL THEN 'no_report'
        WHEN t.is_not_submitted THEN 'not_submitted'
        ELSE 'submitted'
    END AS report_status
FROM team_games tg
LEFT JOIN latest_report l ON l.game_id = tg.game_id
LEFT JOIN team_on_report t ON t.game_id = tg.game_id AND t.team_id = tg.team_id
