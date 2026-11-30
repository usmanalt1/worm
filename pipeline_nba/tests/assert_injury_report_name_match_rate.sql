-- Fails a season where under 97% of the distinct names listed match a player; a drop
-- usually means a new report layout or a renamed player needing injury_name_overrides.
select
    season,
    count(*) as names,
    count(player_id) as matched
from (
    select distinct season, team_id, player_name_key, player_id
    from {{ ref('int_official_injury_report_players') }}
    where not is_not_submitted
) names
group by season
having count(player_id) < 0.97 * count(*)
