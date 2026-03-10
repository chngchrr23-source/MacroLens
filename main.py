"""
MacroLens - Macro Economics AI Tracker
Main application entry point
"""

import asyncio
import logging
from datetime import datetime

from config import Config
from ingestion.feed_manager import FeedManager
from processing.pipeline import DataPipeline
from ai.nlp_engine import NLPEngine
from analytics.theme_tracker import ThemeTracker
from analytics.risk_engine import MacroRiskEngine
from analytics.knowledge_graph import KnowledgeGraph
from storage.database import Database
from api.server import APIServer

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(name)s: %(message)s'
)
logger = logging.getLogger(__name__)


async def main():
    logger.info("Starting MacroLens - Macro Economics AI Tracker")

    # Initialize components
    config = Config()
    db = Database(config)
    await db.initialize()

    nlp_engine = NLPEngine(config)
    theme_tracker = ThemeTracker(db)
    risk_engine = MacroRiskEngine(nlp_engine)
    knowledge_graph = KnowledgeGraph(db)

    pipeline = DataPipeline(
        nlp_engine=nlp_engine,
        theme_tracker=theme_tracker,
        risk_engine=risk_engine,
        knowledge_graph=knowledge_graph,
        db=db
    )

    feed_manager = FeedManager(config, pipeline)
    api_server = APIServer(config, db, theme_tracker, risk_engine, knowledge_graph)

    # Start ingestion and API server concurrently
    await asyncio.gather(
        feed_manager.start(),
        api_server.start()
    )


if __name__ == "__main__":
    asyncio.run(main())
