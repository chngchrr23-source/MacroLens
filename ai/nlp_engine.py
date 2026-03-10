
import json
import logging
import re
from typing import List, Dict, Optional

logger = logging.getLogger(__name__)

class NLPEngine:
    def __init__(self, config):
        self.config = config
        self.client = None

    async def analyze_article(self, article):
        text = article.get("raw_text", "")
        title = article.get("title", "")
        keyword_themes = self._detect_themes_by_keywords(text + " " + title)
        return {
            "themes": keyword_themes,
            "sentiment": 0.0,
            "sentiment_label": "neutral",
            "urgency": 0.3,
            "entities": {"countries": [], "central_banks": [], "asset_classes": [], "indicators": []},
            "summary": title,
            "risk_implication": None,
            "key_quote": None,
            "event_type": "commentary",
        }

    async def generate_embeddings(self, texts):
        return []

    async def summarize_theme(self, theme_id, recent_headlines):
        return ""

    def _detect_themes_by_keywords(self, text):
        from config import Config
        text_lower = text.lower()
        detected = []
        for theme in Config().macro_themes:
            for kw in theme["keywords"]:
                if kw.lower() in text_lower:
                    detected.append(theme["id"])
                    break
        return detected

    def _extract_summary(self, text, title):
        return title
