WITH reports AS (
    SELECT
        report_at,
        game_date,
        game_time_et,
        matchup,
        team_name,
        -- The report prints "Last, First"; blank means the team has not filed yet.
        CASE
            WHEN player_name = '' THEN NULL
            WHEN player_name LIKE '%,%'
                THEN TRIM(SPLIT_PART(player_name, ',', 2)) || ' ' || TRIM(SPLIT_PART(player_name, ',', 1))
            ELSE player_name
        END AS player_name,
        status,
        reason,
        season,
        run_timestamp
    FROM {{ source('nba_dataset', 'official_injury_reports') }}
)

SELECT
    report_at,
    game_date,
    game_time_et,
    matchup,
    team_name,
    player_name,
    {{ player_name_key('player_name') }} AS player_name_key,
    status,
    status = 'Not Yet Submitted' AS is_not_submitted,
    reason,
    season,
    run_timestamp
FROM reports
