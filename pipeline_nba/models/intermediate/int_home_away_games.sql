-- Matchup is the usual home/away signal, but a neutral-site game (NBA Cup in Las Vegas,
-- the global games) reads '@' on both team logs, so the schedule's designated home team
-- decides; matchup only covers games the schedule has not loaded.
WITH sides AS (
    SELECT
        t.game_id,
        t.game_date,
        t.season_id,
        t.season,
        t.team_id,
        t.team_abbreviation,
        t.team_name,
        t.wl,
        t.pts,
        t.run_timestamp,
        CASE
            WHEN t.team_id = s.home_team_id THEN TRUE
            WHEN t.team_id = s.away_team_id THEN FALSE
            ELSE COALESCE(t.matchup LIKE '%vs.%', FALSE)
        END AS is_home
    FROM {{ ref('stg_nba_team_logs') }} t
    LEFT JOIN {{ ref('stg_nba_game_schedule') }} s ON s.game_id = t.game_id
),
-- Ranked rather than filtered on is_home, so a game whose two logs agree on a side
-- still produces one home and one away row instead of losing its away side.
ranked AS (
    SELECT
        sides.*,
        ROW_NUMBER() OVER (PARTITION BY game_id ORDER BY is_home DESC, team_id) AS side
    FROM sides
),
-- Pivoted rather than self-joined: a join on the CTE planned as a 157M-row nested loop.
played AS (
    SELECT
        game_id,
        MAX(CASE WHEN side = 1 THEN game_date END)         AS game_date,
        MAX(CASE WHEN side = 1 THEN season_id END)         AS season_id,
        MAX(CASE WHEN side = 1 THEN season END)            AS season,
        MAX(CASE WHEN side = 1 THEN team_id END)           AS home_team_id,
        MAX(CASE WHEN side = 1 THEN team_abbreviation END) AS home_team_abbreviation,
        MAX(CASE WHEN side = 1 THEN team_name END)         AS home_team_name,
        MAX(CASE WHEN side = 1 THEN pts END)               AS home_pts,
        MAX(CASE WHEN side = 1 THEN wl END)                AS home_wl,
        MAX(CASE WHEN side = 2 THEN team_id END)           AS away_team_id,
        MAX(CASE WHEN side = 2 THEN team_abbreviation END) AS away_team_abbreviation,
        MAX(CASE WHEN side = 2 THEN team_name END)         AS away_team_name,
        MAX(CASE WHEN side = 2 THEN pts END)               AS away_pts,
        MAX(CASE WHEN side = 2 THEN wl END)                AS away_wl,
        -- The staging dedup is per team-game, so the two logs can land in different runs.
        MAX(CASE WHEN side <= 2 THEN run_timestamp END)    AS run_timestamp
    FROM ranked
    GROUP BY game_id
    -- a game with only one team log yet has no away side
    HAVING COUNT(CASE WHEN side = 2 THEN 1 END) > 0
),
-- Scheduled games with no box score yet; excluded once played, so the real result wins.
latest_season_id AS (
    SELECT MAX(season_id) AS season_id
    FROM {{ ref('stg_nba_game_schedule') }}
),

nba_teams as (
    SELECT team_id, team_abbreviation, team_name
    FROM {{ ref('stg_nba_teams') }} team_stats
    inner join latest_season_id lsi on lsi.season_id = team_stats.season_id
),

scheduled AS (
    SELECT
        s.game_id,
        s.game_date,
        s.season_id,
        s.season,
        s.home_team_id,
        ht.team_abbreviation AS home_team_abbreviation,
        ht.team_name         AS home_team_name,
        CAST(NULL AS DOUBLE PRECISION) AS home_pts,
        CAST(NULL AS VARCHAR)          AS home_wl,
        s.away_team_id,
        awt.team_abbreviation AS away_team_abbreviation,
        awt.team_name         AS away_team_name,
        CAST(NULL AS DOUBLE PRECISION) AS away_pts,
        CAST(NULL AS VARCHAR)          AS away_wl,
        s.run_timestamp
    FROM {{ ref('stg_nba_game_schedule') }} s
    LEFT JOIN nba_teams ht ON ht.team_id = s.home_team_id
    LEFT JOIN nba_teams awt ON awt.team_id = s.away_team_id
    WHERE s.game_id NOT IN (SELECT game_id FROM played)
)

SELECT * FROM played
UNION ALL
SELECT * FROM scheduled