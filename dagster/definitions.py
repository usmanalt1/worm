import django_setup  # noqa: F401  # configure Django before assets import backend code

from dagster import (
    AssetSelection,
    DefaultScheduleStatus,
    Definitions,
    ScheduleDefinition,
    define_asset_job,
    in_process_executor,
)

from alerts import email_alert_sensors
from assets import (
    backfill_dbt_marts,
    backfill_nba_data,
    backfill_postgres_tables,
    backtest_scorecard,
    bigquery_tables,
    dbt_marts,
    injury_report_marts,
    latest_nba_data,
    live_predictions,
    postgres_raw_tables,
    pregame_postgres_tables,
    pregame_predictions,
    team_strength,
    todays_injury_reports,
)

# in_process: the assets are sequential, so forking only re-imports Django and sklearn
# per child - and the multiprocess executor SIGBUSes in this container.
nightly_pipeline = define_asset_job(
    "nightly_pipeline",
    selection=AssetSelection.assets(
        latest_nba_data, postgres_raw_tables, dbt_marts, team_strength, live_predictions,
    ),
    executor_def=in_process_executor,
    description="Collect the live season, load it, rebuild the marts, re-predict the upcoming slate.",
)

# Collect, load and rebuild in one job: the run_id hands off in-process, so splitting
# these would lose it. Config comes from the workflow, which has no schedule.
backfill_pipeline = define_asset_job(
    "backfill_pipeline",
    selection=AssetSelection.assets(
        backfill_nba_data, backfill_postgres_tables, backfill_dbt_marts,
    ),
    executor_def=in_process_executor,
    description="Re-collect chosen seasons, season types and tables, then rebuild the marts.",
)

# No schedule here: prod triggers it hourly from Cloud Scheduler via pregame.yml, which
# skips the run unless a game tips off soon.
pregame_pipeline = define_asset_job(
    "pregame_pipeline",
    selection=AssetSelection.assets(
        todays_injury_reports, pregame_postgres_tables, injury_report_marts, pregame_predictions,
    ),
    executor_def=in_process_executor,
    description="Collect today's injury reports, rebuild the injury marts, re-predict games not yet started.",
)

backtest_pipeline = define_asset_job(
    "backtest_pipeline",
    selection=AssetSelection.assets(backtest_scorecard),
    executor_def=in_process_executor,
    description="Score every strategy against the last completed season.",
)

# 09:00 London = 04:00 ET, after the last west-coast game. Explicit timezone, or this
# drifts against the games twice a year.
nightly_schedule = ScheduleDefinition(
    name="nightly_pipeline_schedule",
    job=nightly_pipeline,
    cron_schedule="0 9 * * *",
    execution_timezone="Europe/London",
    default_status=DefaultScheduleStatus.RUNNING,
)

# Stopped by default; mainly useful out of season or after a model change.
backtest_schedule = ScheduleDefinition(
    name="backtest_pipeline_schedule",
    job=backtest_pipeline,
    cron_schedule="0 11 * * 1",
    execution_timezone="Europe/London",
    default_status=DefaultScheduleStatus.STOPPED,
)

defs = Definitions(
    assets=[
        latest_nba_data,
        postgres_raw_tables,
        dbt_marts,
        team_strength,
        live_predictions,
        backtest_scorecard,
        bigquery_tables,
        backfill_nba_data,
        backfill_postgres_tables,
        backfill_dbt_marts,
        todays_injury_reports,
        pregame_postgres_tables,
        injury_report_marts,
        pregame_predictions,
    ],
    jobs=[nightly_pipeline, backfill_pipeline, backtest_pipeline, pregame_pipeline],
    schedules=[nightly_schedule, backtest_schedule],
    sensors=email_alert_sensors(nightly_pipeline),
)
