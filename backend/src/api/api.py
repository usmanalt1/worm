import pandas as pd
from nba_api.stats.library.parameters import SeasonTypePlayoffs, SeasonType
from ninja import Router
from ninja import Schema
from ninja_extra import NinjaExtraAPI
import logging
from services.data_collection.build_data_service import BuildDataService
from services.db.db_service import DBService
from typing import Optional, Dict, Any, List
from asgiref.sync import sync_to_async
import asyncio
from services.db.async_db import db_thread
from services.object_storage.service import ObjectStorageService
from services.warehouse_storage.duck_db.service import DuckDBService
from services.warehouse_storage.bigquery.service import BigQueryService
from api.db_api import router as db_router
from api.model_api import router as model_router
from api.analytics_api import router as analytics_router
from api.llm_api import router as llm_router
from api.live_api import router as live_router
from services.db.service import Service
from app.models import DimPlayers
from ninja_jwt.controller import NinjaJWTDefaultController
from .auth_api import router as auth_router
from ninja_jwt.authentication import AsyncJWTAuth


logger = logging.getLogger(__name__)

router = Router(auth=AsyncJWTAuth(), tags=["nba"])

api = NinjaExtraAPI()
api.register_controllers(NinjaJWTDefaultController) 
api.add_router("/auth/", auth_router)

api.add_router("/nba/", router)
api.add_router("/nba/db/", db_router)
api.add_router("/nba/model/", model_router)
api.add_router("/nba/analytics/", analytics_router)
api.add_router("/nba/llm/", llm_router)
api.add_router("/nba/live/", live_router)

class NBADataResponseSchema(Schema):
    success: bool
    error: Optional[str] = None
    records: Optional[List[Dict[str, Any]]] = None

@router.get("/collect/all", response=NBADataResponseSchema)
async def collect_all(request):
    try:
        def sync_collect_and_upsert():
            raw_tables = BuildDataService().build_nba_data()
            logger.info("Raw NBA data collected successfully.")
            
            db_operations = DBService()
            db_operations.upsert_nba_data(raw_tables)
            logger.info("NBA data upserted to the database successfully.")

        await db_thread(sync_collect_and_upsert)
            
    except Exception as e:
        logger.error(f"Error during data collection and upsert: {e}")
        return NBADataResponseSchema(success=False, error=str(e))
    
    return NBADataResponseSchema(success=True)

# must stay registered BEFORE "/collect/{table_name}", which would otherwise match "latest"
@router.get("/collect/latest", response=NBADataResponseSchema)
async def collect_latest(request, season_year: str = None):
    """Collect the in-progress season under one run_id, which it returns."""
    try:
        def sync_collect():
            return BuildDataService().build_latest_data(season_year=season_year)

        result = await db_thread(sync_collect)
        logger.info(f"Latest data collection finished: {result}")
    except Exception as e:
        logger.error(f"Error collecting latest data: {e}")
        return NBADataResponseSchema(success=False, error=str(e))

    return NBADataResponseSchema(success=True, records=[result])

@router.get("/collect/player_awards", response=NBADataResponseSchema)
async def collect_player_awards_data(request):

    try:
        logging.info("Generating Player Awards...")

        def sync_build_player_awards():
            try:
                all_players = Service(DimPlayers).get_all_players()
                players_df = pd.DataFrame([p.player_id for p in all_players], columns=["player_id"])

                build_service = BuildDataService()
                result = build_service.build_player_awards(players_table=players_df)
                logger.info(f"Player awards build result: {result}")
            except Exception as e:
                logger.error(f"Error loading player awards: {e}")

        await db_thread(sync_build_player_awards)
    except Exception as e:
        logger.error(f"Error during player awards collection: {e}")
        return NBADataResponseSchema(success=False, error=str(e))

    return NBADataResponseSchema(success=True)

# must stay registered AFTER "/collect/player_awards", which {table_name} would otherwise swallow
@router.get("/collect/{table_name}", response=NBADataResponseSchema)
async def collect_data_by_table(request, table_name: str):
    try:
        def sync_collect():
            raw_tables = BuildDataService().build_nba_data(table_name=table_name)
            logger.info(f"Raw NBA data for table {table_name} collected successfully.")
            
            db_operations = DBService()
            db_operations.upsert_nba_data(raw_tables, get_table_name=table_name)
            logger.info(f"NBA data for table {table_name} upserted to the database successfully.")
        await sync_to_async(sync_collect)()
        
    except Exception as e:
        logger.error(f"Error during data collection and upsert for table {table_name}: {e}")
        return NBADataResponseSchema(success=False, error=str(e))
    
    return NBADataResponseSchema(success=True)

@router.get("/collect/season/{season_year}", response=NBADataResponseSchema)
async def collect_data_by_season(request, season_year: str):
        try:
            # TODO validate season_year format ("2022-23")
            split_year = season_year.split("-")
            season_id = f"{split_year[0][-2:]}0{split_year[1][-2:]}"
            object_storage_service = ObjectStorageService().get_storage()
            run_timestamp = pd.Timestamp.now()
            def sync_collect_and_upsert_for_date(object_storage_service=object_storage_service):
                raw_tables = BuildDataService().build_nba_data(season_id=season_id, season_year=season_year)
                logger.info(f"Raw NBA data for table collected successfully.")

                for table_name, df in raw_tables.items():
                    df["run_timestamp"] = run_timestamp
                    object_storage_service.save(df=df, file_name=table_name, season=season_year)
                    logger.info(f"NBA data for table {table_name} saved to object storage successfully.")

            await db_thread(sync_collect_and_upsert_for_date)
        except Exception as e:
            logger.error(f"Error during data collection and upsert: {e}")
            return NBADataResponseSchema(success=False, error=str(e))
        
        return NBADataResponseSchema(success=True)

@router.get("/collect/season/{season_year}/{seasons}/team_roster={team_roster}", response=NBADataResponseSchema)
async def collect_data_by_number_of_seasons(request, season_year: str, seasons: int, team_roster: bool):
        try:
            # TODO validate season_year format ("2022-23")
            if team_roster:
                logger.info("validate team_roster")
                if not isinstance(team_roster, bool):
                    raise ValueError("team_roster parameter must be a boolean value (true or false)")
            split_year = season_year.split("-")
            season_id = f"{split_year[0][-2:]}0{split_year[1][-2:]}"
            object_storage_service = ObjectStorageService().get_storage()
            def sync_collect_and_upsert_for_date(object_storage_service=object_storage_service, season_year=season_year, season_id=season_id, seasons=seasons, team_roster=team_roster):
                run_timestamp = pd.Timestamp.now()
                for i in range(seasons):
                    raw_tables = BuildDataService().build_nba_data(season_id=season_id, season_year=season_year, team_roster=team_roster)
                    logger.info(f"Raw NBA data for table collected successfully.")
                    
                    for table_name, df in raw_tables.items():
                        df["run_timestamp"] = run_timestamp
                        object_storage_service.save(df=df, file_name=table_name, season=season_year)
                        logger.info(f"NBA data for table {table_name} saved to object storage successfully.")
                    
                    # step back a season: 2022-23 -> 2021-22, season_id 22023 -> 12022
                    split_year = season_year.split("-")
                    season_year = f"{int(split_year[0]) - 1}-{str(int(split_year[1]) - 1)[-2:]}"
                    season_id = f"{str(int(season_id[:2]) - 1)}0{str(int(season_id[2:]) - 1)}"

            asyncio.create_task(db_thread(sync_collect_and_upsert_for_date))
        except Exception as e:
            logger.error(f"Error during data collection and upsert: {e}")
            return NBADataResponseSchema(success=False, error=str(e))
        
        return NBADataResponseSchema(success=True)


@router.get("/collect/advanced_season_stats/{seasons}", response=NBADataResponseSchema)
async def collect_advanced_season_stats(request, seasons: str, season_types: str = None):
    """Collect season-level advanced stats for a comma separated list of seasons."""
    try:
        season_list = [s.strip() for s in seasons.split(",") if s.strip()]
        type_map = {"regular": SeasonType.default, "playoffs": SeasonTypePlayoffs.playoffs}
        type_list = None
        if season_types:
            type_list = [type_map[t.strip()] for t in season_types.split(",") if t.strip()]

        def sync_collect():
            return BuildDataService().build_advanced_season_stats(
                seasons=season_list, season_types=type_list,
            )

        result = await db_thread(sync_collect)
        logger.info(f"Advanced season stats collection finished: {result}")
    except Exception as e:
        logger.error(f"Error collecting advanced season stats: {e}")
        return NBADataResponseSchema(success=False, error=str(e))

    return NBADataResponseSchema(success=True, records=[result])

@router.get("/load_to_postgres", response=NBADataResponseSchema)
async def load_data_to_postgres(request, run_id: str = None):
    """Load a run's parquet into the raw Postgres tables. Defaults to the newest run."""
    try:
        def sync_load_data():
            db_operations = DBService()
            return db_operations.save(run_id=run_id)

        loaded = await db_thread(sync_load_data)
    except Exception as e:
        logger.error(f"Error loading data from object storage to Postgres: {e}")
        return NBADataResponseSchema(success=False, error=str(e))

    return NBADataResponseSchema(success=True, records=[loaded])

@router.get("/load_to_bigquery/{seasons}", response=NBADataResponseSchema)
async def load_data_from_gcs_to_bigquery(request, seasons: str):
    # comma separated, e.g. "1,2,3"
    seasons = [s.strip() for s in seasons.split(",")]
    try:
        bigquery_service = BigQueryService()
        def sync_load_data():
            bigquery_service.load_latest_data_from_gcs_to_bigquery(seasons=seasons)
        
        await db_thread(sync_load_data)
    except Exception as e:
        logger.error(f"Error loading data from GCS to BigQuery: {e}")
        return NBADataResponseSchema(success=False, error=str(e))
    
    return NBADataResponseSchema(success=True)

@router.get("/load_to_duckdb", response=NBADataResponseSchema)
async def load_data_from_lfs_to_duckdb(request):
    try:
        def sync_load_data():
            duckdb_service = DuckDBService()
        
        await db_thread(sync_load_data)
    except Exception as e:
        logger.error(f"Error loading data from local file system to DuckDB: {e}")
        return NBADataResponseSchema(success=False, error=str(e))
    return NBADataResponseSchema(success=True)


# must stay registered BEFORE "/collect/season/{table_name}/{season_year}", which would otherwise swallow it
@router.get("/collect/season/game_schedule/{season_year}", response=NBADataResponseSchema)
async def collect_game_schedule_by_season(request, season_year: str):
    try:
        def sync_collect():
            split_year = season_year.split("-")
            season_id = f"{split_year[0][-2:]}0{split_year[1][-2:]}"
            raw_tables = BuildDataService().build_nba_data(season_id=season_id, season_year=season_year, game_schedule=True)
            logger.info(f"Raw NBA data for game schedule collected successfully.")
            object_storage_service = ObjectStorageService().get_storage()

            for table_name, df in raw_tables.items():
                run_timestamp = pd.Timestamp.now()
                df["run_timestamp"] = run_timestamp
                object_storage_service.save(df=df, file_name=table_name, season=season_year)

                logger.info(f"NBA data for table {table_name} saved to object storage successfully.")
                
        await db_thread(sync_collect)

        def sync_load_data():
            db_operations = DBService()
            db_operations.save()
        
        await db_thread(sync_load_data)
        
    except Exception as e:
        logger.error(f"Error during data collection and upsert for game schedule: {e}")
        return NBADataResponseSchema(success=False, error=str(e))
    
    return NBADataResponseSchema(success=True)

@router.get("/collect/season/{table_name}/{season_year}", response=NBADataResponseSchema)
async def collect_data_by_table_season(request, table_name: str, season_year: str):
    try:
        def sync_collect():
            split_year = season_year.split("-")
            season_id = f"{split_year[0][-2:]}0{split_year[1][-2:]}"
            raw_tables = BuildDataService().build_nba_data(table_name=table_name, season_id=season_id, season_year=season_year)
            logger.info(f"Raw NBA data for table {table_name} collected successfully.")

            db_operations = DBService()
            db_operations.upsert_nba_data(raw_tables=raw_tables, get_table_name=table_name)
            logger.info(f"NBA data for table {table_name} upserted to the database successfully.")
        await sync_to_async(sync_collect)()

    except Exception as e:
        logger.error(f"Error during data collection and upsert for table {table_name}: {e}")
        return NBADataResponseSchema(success=False, error=str(e))

    return NBADataResponseSchema(success=True)

@router.get("/stats/{table_name}")
async def get_table_data(request, table_name: str):
    try:
        def sync_get_data():
            db_operations = DBService()
            records = db_operations.get_table_data(table_name)
            return records

        records = await sync_to_async(sync_get_data)()
    except Exception as e:
        logger.error(f"Error retrieving data for table {table_name}: {e}")
        return NBADataResponseSchema(success=False, error=str(e))
    
    return NBADataResponseSchema(success=True, records=records)

@router.get("/model/run")
async def run_model(request):
    try:
        from services.predictive_model.service import PredictiveModelService

        def sync_run_model():
            predictive_model_service = PredictiveModelService()
            classification_report = predictive_model_service.run()
            return classification_report

        classification_report = await sync_to_async(sync_run_model)()
        return NBADataResponseSchema(success=True)
    except Exception as e:
        logger.error(f"Error running predictive model: {e}")
        return NBADataResponseSchema(success=False, error=str(e))

