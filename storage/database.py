"""
Database Layer - SQLite for articles and time-series, JSON for knowledge graph
"""

import aiosqlite
import json
import logging
import os
from typing import List, Dict, Optional
from datetime import datetime, timezone, timedelta

logger = logging.getLogger(__name__)

SCHEMA = """
CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    summary TEXT,
    url TEXT,
    source TEXT,
    category TEXT,
    published_at TEXT,
    themes TEXT,           -- JSON list
    sentiment REAL,
    sentiment_label TEXT,
    urgency REAL,
    entities TEXT,         -- JSON dict
    risk_implication TEXT,
    key_quote TEXT,
    event_type TEXT,
    ingested_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_articles_published ON articles(published_at);
CREATE INDEX IF NOT EXISTS idx_articles_source ON articles(source);
CREATE INDEX IF NOT EXISTS idx_articles_urgency ON articles(urgency);

CREATE TABLE IF NOT EXISTS theme_timeseries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    theme_id TEXT NOT NULL,
    timestamp TEXT NOT NULL,
    article_count INTEGER,
    avg_sentiment REAL,
    avg_urgency REAL
);

CREATE INDEX IF NOT EXISTS idx_theme_ts ON theme_timeseries(theme_id, timestamp);

CREATE TABLE IF NOT EXISTS risk_alerts (
    id TEXT PRIMARY KEY,
    rule_id TEXT,
    source TEXT,
    risk_chain TEXT,
    severity TEXT,
    article_id TEXT,
    article_title TEXT,
    themes TEXT,
    affected_assets TEXT,
    timestamp TEXT
);

CREATE TABLE IF NOT EXISTS graph_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    timestamp TEXT,
    data TEXT  -- JSON
);
"""


class Database:
    def __init__(self, config):
        self.config = config
        self.db_path = config.db_path
        self.graph_db_path = config.graph_db_path

    async def initialize(self):
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        os.makedirs(os.path.dirname(self.graph_db_path), exist_ok=True)
        async with aiosqlite.connect(self.db_path) as db:
            await db.executescript(SCHEMA)
            await db.commit()
        logger.info(f"Database initialized at {self.db_path}")

    async def save_articles(self, articles: List[Dict]):
        async with aiosqlite.connect(self.db_path) as db:
            now = datetime.now(timezone.utc).isoformat()
            for a in articles:
                try:
                    await db.execute("""
                        INSERT OR IGNORE INTO articles
                        (id, title, summary, url, source, category, published_at, themes,
                         sentiment, sentiment_label, urgency, entities, risk_implication,
                         key_quote, event_type, ingested_at)
                        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """, (
                        a.get("id"), a.get("title", ""), a.get("summary", ""),
                        a.get("url", ""), a.get("source", ""), a.get("category", ""),
                        a.get("published_at", now),
                        json.dumps(a.get("themes", [])),
                        a.get("sentiment", 0.0), a.get("sentiment_label", "neutral"),
                        a.get("urgency", 0.3),
                        json.dumps(a.get("entities", {})),
                        a.get("risk_implication"), a.get("key_quote"),
                        a.get("event_type", "commentary"), now
                    ))
                except Exception as e:
                    logger.warning(f"Failed to save article {a.get('id')}: {e}")
            await db.commit()

    async def save_theme_timeseries(self, records: List[Dict]):
        async with aiosqlite.connect(self.db_path) as db:
            for r in records:
                await db.execute("""
                    INSERT INTO theme_timeseries (theme_id, timestamp, article_count, avg_sentiment, avg_urgency)
                    VALUES (?,?,?,?,?)
                """, (r["theme_id"], r["timestamp"], r["article_count"], r["avg_sentiment"], r["avg_urgency"]))
            await db.commit()

    async def save_alerts(self, alerts: List[Dict]):
        async with aiosqlite.connect(self.db_path) as db:
            for a in alerts:
                alert_id = f"{a.get('id', a.get('source',''))}-{a.get('article_id','')}-{a.get('timestamp','')}"
                await db.execute("""
                    INSERT OR IGNORE INTO risk_alerts
                    (id, rule_id, source, risk_chain, severity, article_id, article_title, themes, affected_assets, timestamp)
                    VALUES (?,?,?,?,?,?,?,?,?,?)
                """, (
                    alert_id, a.get("id"), a.get("source"), a.get("risk_chain"),
                    a.get("severity"), a.get("article_id"), a.get("article_title"),
                    json.dumps(a.get("themes", [])), json.dumps(a.get("affected_assets", [])),
                    a.get("timestamp")
                ))
            await db.commit()

    async def save_graph_snapshot(self, graph_data: Dict):
        async with aiosqlite.connect(self.db_path) as db:
            await db.execute(
                "INSERT INTO graph_snapshots (timestamp, data) VALUES (?,?)",
                (datetime.now(timezone.utc).isoformat(), json.dumps(graph_data))
            )
            # Keep only latest 10 snapshots
            await db.execute("""
                DELETE FROM graph_snapshots WHERE id NOT IN (
                    SELECT id FROM graph_snapshots ORDER BY id DESC LIMIT 10
                )
            """)
            await db.commit()

    async def get_theme_timeseries(self, theme_id: str, hours: int = 72) -> List[Dict]:
        cutoff = (datetime.now(timezone.utc) - timedelta(hours=hours)).isoformat()
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("""
                SELECT * FROM theme_timeseries
                WHERE theme_id = ? AND timestamp >= ?
                ORDER BY timestamp ASC
            """, (theme_id, cutoff)) as cursor:
                rows = await cursor.fetchall()
                return [dict(r) for r in rows]

    async def get_theme_daily_series(self, theme_id: str, days: int = 30) -> List[Dict]:
        cutoff = (datetime.now(timezone.utc) - timedelta(days=days)).isoformat()
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute("""
                SELECT date(timestamp) as day,
                       SUM(article_count) as total_articles,
                       AVG(avg_sentiment) as avg_sentiment,
                       AVG(avg_urgency) as avg_urgency
                FROM theme_timeseries
                WHERE theme_id = ? AND timestamp >= ?
                GROUP BY day
                ORDER BY day ASC
            """, (theme_id, cutoff)) as cursor:
                rows = await cursor.fetchall()
                return [dict(r) for r in rows]

    async def get_articles(self, theme_id: Optional[str] = None, limit: int = 50,
                           min_urgency: float = 0.0, source: Optional[str] = None) -> List[Dict]:
        conditions = ["1=1"]
        params = []
        if theme_id:
            conditions.append("themes LIKE ?")
            params.append(f'%"{theme_id}"%')
        if min_urgency > 0:
            conditions.append("urgency >= ?")
            params.append(min_urgency)
        if source:
            conditions.append("source = ?")
            params.append(source)

        query = f"""
            SELECT * FROM articles
            WHERE {' AND '.join(conditions)}
            ORDER BY published_at DESC
            LIMIT ?
        """
        params.append(limit)

        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(query, params) as cursor:
                rows = await cursor.fetchall()
                results = []
                for r in rows:
                    d = dict(r)
                    d["themes"] = json.loads(d.get("themes", "[]"))
                    d["entities"] = json.loads(d.get("entities", "{}"))
                    results.append(d)
                return results

    async def get_alerts(self, limit: int = 50, severity: Optional[str] = None) -> List[Dict]:
        conditions = ["1=1"]
        params = []
        if severity:
            conditions.append("severity = ?")
            params.append(severity)
        query = f"""
            SELECT * FROM risk_alerts
            WHERE {' AND '.join(conditions)}
            ORDER BY timestamp DESC LIMIT ?
        """
        params.append(limit)
        async with aiosqlite.connect(self.db_path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(query, params) as cursor:
                rows = await cursor.fetchall()
                return [dict(r) for r in rows]

    async def get_stats(self) -> Dict:
        async with aiosqlite.connect(self.db_path) as db:
            async with db.execute("SELECT COUNT(*) FROM articles") as c:
                total_articles = (await c.fetchone())[0]
            async with db.execute("SELECT COUNT(*) FROM risk_alerts") as c:
                total_alerts = (await c.fetchone())[0]
            async with db.execute(
                "SELECT COUNT(*) FROM articles WHERE ingested_at >= datetime('now', '-24 hours')"
            ) as c:
                articles_today = (await c.fetchone())[0]
        return {
            "total_articles": total_articles,
            "total_alerts": total_alerts,
            "articles_last_24h": articles_today,
        }
