"""
API Server - FastAPI REST backend for the dashboard
"""

import logging
from typing import List, Optional
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

logger = logging.getLogger(__name__)


class APIServer:
    def __init__(self, config, db, theme_tracker, risk_engine, knowledge_graph):
        self.config = config
        self.db = db
        self.theme_tracker = theme_tracker
        self.risk_engine = risk_engine
        self.kg = knowledge_graph
        self.app = self._build_app()

    def _build_app(self) -> FastAPI:
        app = FastAPI(title="MacroLens API", version="1.0.0")
        app.add_middleware(
            CORSMiddleware,
            allow_origins=["*"],
            allow_methods=["*"],
            allow_headers=["*"],
        )

        @app.get("/health")
        async def health():
            return {"status": "ok"}

        @app.get("/api/stats")
        async def get_stats():
            return await self.db.get_stats()

        # ── Theme endpoints ──────────────────────────────────────────────
        @app.get("/api/themes")
        async def get_all_themes():
            """Heatmap data: all theme statuses"""
            return await self.theme_tracker.get_all_theme_statuses()

        @app.get("/api/themes/{theme_id}")
        async def get_theme(theme_id: str):
            status = await self.theme_tracker.get_theme_status(theme_id)
            history = await self.theme_tracker.get_theme_history(theme_id)
            articles = await self.db.get_articles(theme_id=theme_id, limit=20)
            return {"status": status, "history": history, "articles": articles}

        @app.get("/api/themes/{theme_id}/history")
        async def get_theme_history(theme_id: str, days: int = Query(30, ge=1, le=365)):
            return await self.theme_tracker.get_theme_history(theme_id, days=days)

        # ── Article endpoints ────────────────────────────────────────────
        @app.get("/api/articles")
        async def get_articles(
            theme: Optional[str] = None,
            source: Optional[str] = None,
            min_urgency: float = Query(0.0, ge=0.0, le=1.0),
            limit: int = Query(50, ge=1, le=200),
        ):
            return await self.db.get_articles(
                theme_id=theme, source=source,
                min_urgency=min_urgency, limit=limit
            )

        # ── Risk endpoints ───────────────────────────────────────────────
        @app.get("/api/alerts")
        async def get_alerts(
            severity: Optional[str] = None,
            limit: int = Query(50, ge=1, le=200),
        ):
            return await self.db.get_alerts(limit=limit, severity=severity)

        @app.get("/api/risk-matrix")
        async def get_risk_matrix():
            return self.risk_engine.get_risk_matrix()

        # ── Knowledge graph endpoints ────────────────────────────────────
        @app.get("/api/graph/summary")
        async def get_graph_summary():
            return self.kg.get_summary()

        @app.get("/api/graph/cross-themes")
        async def get_cross_themes():
            return self.kg.get_cross_theme_connections()

        @app.get("/api/graph/entity/{entity_id:path}")
        async def get_entity(entity_id: str):
            return self.kg.get_entity_connections(entity_id)

        return app

    async def start(self):
        config = uvicorn.Config(
            self.app,
            host=self.config.api_host,
            port=self.config.api_port,
            log_level="info"
        )
        server = uvicorn.Server(config)
        logger.info(f"API server starting on {self.config.api_host}:{self.config.api_port}")
        await server.serve()
