with source as (
    select * from {{ ref('stg_nba_player_logs') }}
    {% if is_incremental() %}
    where run_timestamp >= (select coalesce(max(run_timestamp), '1900-01-01') from {{ this }})
    {% endif %}
)

select 
    season_id,
    player_id,
    -- denormalised: dim_players covers only the latest season
    player_name,
    team_id,
    game_id,
    wl,
    min,
    fgm,
    fga,
    fg_pct,
    fg3m,
    fg3a,
    fg3_pct,
    ftm,
    fta,
    ft_pct,
    oreb,
    dreb,
    reb,
    ast,
    stl,
    blk,
    tov,
    pf,
    pts,
    plus_minus,
    season,
    {{ season_type_from_season_id('season_id') }} as season_type,
    run_timestamp
FROM source