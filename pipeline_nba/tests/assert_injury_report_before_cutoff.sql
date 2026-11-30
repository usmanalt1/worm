-- Any row here used a report published at or after its game's cutoff, which the model would
-- train on but could never have had live.
SELECT a.game_id, a.team_id, a.player_id, a.report_at, s.cutoff_at
FROM {{ ref('mart_game_availability') }} a
INNER JOIN {{ ref('mart_team_game_report_status') }} s
    ON s.game_id = a.game_id AND s.team_id = a.team_id
WHERE a.report_at >= s.cutoff_at
