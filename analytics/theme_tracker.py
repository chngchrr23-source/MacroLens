"""
Theme Tracker - Tracks macro theme evolution over time
Detects "hot" themes (rising) and "cooling" themes (falling)
"""

import logging
from typing import List, Dict, Optional
from datetime import datetime, timezone, timedelta
from collections import defaultdict
import math

logger = logging.getLogger(__name__)


class ThemeTracker:
    def __init__(self, db):
        self.db = db

    async def update(self, articles: List[Dict]):
        """Update theme time-series from a batch of enriched articles"""
        if not articles:
            return

        # Aggregate by theme
        theme_data = defaultdict(lambda: {
            "count": 0,
            "sentiment_sum": 0.0,
            "urgency_sum": 0.0,
            "article_ids": [],
            "headlines": []
        })

        for article in articles:
            themes = article.get("themes", [])
            for theme_id in themes:
                d = theme_data[theme_id]
                d["count"] += 1
                d["sentiment_sum"] += article.get("sentiment", 0.0)
                d["urgency_sum"] += article.get("urgency", 0.3)
                d["article_ids"].append(article.get("id", ""))
                d["headlines"].append(article.get("title", ""))

        # Write to time-series DB
        ts = datetime.now(timezone.utc).isoformat()
        records = []
        for theme_id, data in theme_data.items():
            count = data["count"]
            avg_sentiment = data["sentiment_sum"] / count if count > 0 else 0.0
            avg_urgency = data["urgency_sum"] / count if count > 0 else 0.0
            records.append({
                "theme_id": theme_id,
                "timestamp": ts,
                "article_count": count,
                "avg_sentiment": round(avg_sentiment, 4),
                "avg_urgency": round(avg_urgency, 4),
            })

        if records:
            await self.db.save_theme_timeseries(records)

    async def get_theme_status(self, theme_id: str, window_hours: int = 72) -> Dict:
        """
        Compute current status of a theme:
        - velocity: rate of change in article volume
        - heat_score: composite momentum score 0-100
        - trend: "rising" | "hot" | "cooling" | "stable" | "dormant"
        - sentiment_trend: direction of sentiment
        """
        series = await self.db.get_theme_timeseries(theme_id, hours=window_hours)
        if not series:
            return {"theme_id": theme_id, "trend": "dormant", "heat_score": 0, "velocity": 0}

        # Split into first half and second half to detect trend direction
        mid = len(series) // 2
        first_half = series[:mid]
        second_half = series[mid:]

        def avg_count(data): 
            return sum(r["article_count"] for r in data) / len(data) if data else 0

        early_count = avg_count(first_half)
        recent_count = avg_count(second_half)
        total_count = sum(r["article_count"] for r in series)
        avg_sentiment = sum(r["avg_sentiment"] for r in series) / len(series)
        avg_urgency = sum(r["avg_urgency"] for r in series) / len(series)

        # Velocity: % change from first half to second half
        velocity = ((recent_count - early_count) / early_count * 100) if early_count > 0 else 0

        # Heat score: weighted composite
        # - recent volume (normalized)
        # - velocity 
        # - urgency
        max_plausible_count = 50  # articles per window
        volume_score = min(total_count / max_plausible_count, 1.0) * 40
        velocity_score = min(max(velocity / 100, -1), 1) * 30 + 30  # 0-60 range
        urgency_score = avg_urgency * 20
        heat_score = round(volume_score + velocity_score + urgency_score)
        heat_score = max(0, min(100, heat_score))

        # Trend classification
        if total_count < 2:
            trend = "dormant"
        elif heat_score >= 75:
            trend = "hot"
        elif velocity > 30:
            trend = "rising"
        elif velocity < -30:
            trend = "cooling"
        else:
            trend = "stable"

        return {
            "theme_id": theme_id,
            "trend": trend,
            "heat_score": heat_score,
            "velocity": round(velocity, 1),
            "total_articles": total_count,
            "avg_sentiment": round(avg_sentiment, 3),
            "avg_urgency": round(avg_urgency, 3),
            "sentiment_direction": "bearish" if avg_sentiment < -0.1 else "bullish" if avg_sentiment > 0.1 else "neutral",
        }

    async def get_all_theme_statuses(self) -> List[Dict]:
        """Get status for all tracked themes"""
        from config import Config
        statuses = []
        for theme in Config().macro_themes:
            status = await self.get_theme_status(theme["id"])
            status["label"] = theme["label"]
            statuses.append(status)
        return sorted(statuses, key=lambda x: x["heat_score"], reverse=True)

    async def get_theme_history(self, theme_id: str, days: int = 30) -> List[Dict]:
        """Get daily aggregated time series for a theme"""
        return await self.db.get_theme_daily_series(theme_id, days=days)
