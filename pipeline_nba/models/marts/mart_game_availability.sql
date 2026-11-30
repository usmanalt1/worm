-- Players listed on the report mart_team_game_report_status chose for their team's game.
-- A player missing here was not listed, which means available only where report_status = 'submitted'.
WITH listed AS (
    SELECT
        s.game_id,
        s.game_date,
        s.season,
        s.team_id,
        r.player_id,
        r.player_name,
        r.status,
        r.reason,
        s.report_at,
        FALSE AS is_carried_forward
    FROM {{ ref('mart_team_game_report_status') }} s
    INNER JOIN {{ ref('int_official_injury_report_players') }} r
        ON r.game_id = s.game_id
        AND r.team_id = s.team_id
        AND r.report_at = s.report_at
    WHERE s.report_status = 'submitted'
        AND r.player_id IS NOT NULL
),

not_submitted AS (
    SELECT game_id, game_date, season, team_id, cutoff_at
    FROM {{ ref('mart_team_game_report_status') }}
    WHERE report_status = 'not_submitted'
),

-- One row per report a team filed on, so the range join below scans thousands, not 600k.
team_reports AS (
    SELECT DISTINCT team_id, game_id, game_date, report_at
    FROM {{ ref('int_official_injury_report_players') }}
    WHERE NOT is_not_submitted
),

-- A team that hasn't filed yet still has last game's Out list, which holds its long-term injuries.
previous_report AS (
    SELECT
        n.game_id,
        n.team_id,
        t.game_id AS previous_game_id,
        t.report_at,
        ROW_NUMBER() OVER (PARTITION BY n.game_id, n.team_id ORDER BY t.report_at DESC) AS recency
    FROM not_submitted n
    INNER JOIN team_reports t
        ON t.team_id = n.team_id
        AND t.game_date < n.game_date
        AND t.game_date >= n.game_date - {{ var('injury_report_carry_forward_days', 7) }}
        AND t.report_at < n.cutoff_at
),

carried_forward AS (
    SELECT
        n.game_id,
        n.game_date,
        n.season,
        n.team_id,
        r.player_id,
        r.player_name,
        r.status,
        r.reason,
        p.report_at,
        TRUE AS is_carried_forward
    FROM not_submitted n
    INNER JOIN previous_report p ON p.game_id = n.game_id AND p.team_id = n.team_id AND p.recency = 1
    INNER JOIN {{ ref('int_official_injury_report_players') }} r
        ON r.game_id = p.previous_game_id
        AND r.team_id = p.team_id
        AND r.report_at = p.report_at
    -- Out only: Doubtful and Questionable are about the previous game and rarely carry over.
    WHERE r.status = 'Out'
        AND r.player_id IS NOT NULL
)

SELECT * FROM listed
UNION ALL
SELECT * FROM carried_forward
