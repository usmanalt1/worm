-- One status row per team-game, and one row per player within it.
select game_id, team_id, cast(null as integer) as player_id, 'duplicate team-game' as problem
from {{ ref('mart_team_game_report_status') }}
group by game_id, team_id
having count(*) > 1

union all

select game_id, team_id, player_id, 'duplicate player'
from {{ ref('mart_game_availability') }}
group by game_id, team_id, player_id
having count(*) > 1
