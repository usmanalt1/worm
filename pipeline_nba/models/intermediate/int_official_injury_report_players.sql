-- Report rows matched to game_id, team_id and player_id. Rows for games outside dim_games
-- (Summer League, preseason against non-NBA teams) drop out at the game join.
WITH reports AS (
    SELECT * FROM {{ ref('stg_nba_official_injury_reports') }}
),

teams AS (
    SELECT DISTINCT team_id, team_name
    FROM {{ ref('stg_nba_teams') }}
),

-- Matched on team and date, not the matchup's tricodes, so neutral-site home/away order doesn't matter.
-- One pass over int_home_away_games, a view that takes ~30s to compute.
team_games AS (
    SELECT
        g.game_id,
        g.game_date,
        CASE WHEN s.side = 'home' THEN g.home_team_id ELSE g.away_team_id END AS team_id
    FROM {{ ref('int_home_away_games') }} g
    CROSS JOIN (VALUES ('home'), ('away')) AS s (side)
),

-- Rosters and game logs together: a two-way player can be on one without the other.
known_players AS (
    SELECT DISTINCT
        season,
        CAST(team_id AS INTEGER) AS team_id,
        CAST(player_id AS INTEGER) AS player_id,
        {{ player_name_key('player_name') }} AS player_name_key
    FROM {{ ref('stg_nba_rosters') }}
    UNION
    SELECT DISTINCT
        season,
        CAST(team_id AS INTEGER),
        CAST(player_id AS INTEGER),
        {{ player_name_key('player_name') }}
    FROM {{ ref('int_player_team_history') }}
),

report_names AS (
    SELECT DISTINCT r.season, t.team_id, r.player_name_key
    FROM reports r
    INNER JOIN teams t ON t.team_name = r.team_name
    WHERE r.player_name_key <> ''
),

-- Same team and season first, then same season, then the player's latest season, so a
-- traded player or one with no stats that season still matches.
ranked_matches AS (
    SELECT
        n.season,
        n.team_id,
        n.player_name_key,
        p.player_id,
        ROW_NUMBER() OVER (
            PARTITION BY n.season, n.team_id, n.player_name_key
            ORDER BY
                CASE
                    WHEN p.season = n.season AND p.team_id = n.team_id THEN 1
                    WHEN p.season = n.season THEN 2
                    ELSE 3
                END,
                p.season DESC
        ) AS match_rank
    FROM report_names n
    INNER JOIN known_players p ON p.player_name_key = n.player_name_key
),

player_matches AS (
    SELECT n.season, n.team_id, n.player_name_key, COALESCE(o.player_id, m.player_id) AS player_id
    FROM report_names n
    LEFT JOIN ranked_matches m
        ON m.season = n.season
        AND m.team_id = n.team_id
        AND m.player_name_key = n.player_name_key
        AND m.match_rank = 1
    LEFT JOIN {{ ref('injury_name_overrides') }} o ON o.player_name_key = n.player_name_key
)

SELECT
    r.report_at,
    g.game_id,
    r.game_date,
    r.game_time_et,
    r.season,
    t.team_id,
    pm.player_id,
    r.player_name,
    r.player_name_key,
    r.status,
    r.is_not_submitted,
    r.reason,
    r.run_timestamp
FROM reports r
INNER JOIN teams t ON t.team_name = r.team_name
INNER JOIN team_games g ON g.game_date = r.game_date AND g.team_id = t.team_id
LEFT JOIN player_matches pm
    ON pm.season = r.season
    AND pm.team_id = t.team_id
    AND pm.player_name_key = r.player_name_key
