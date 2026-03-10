"""
Data Processing Pipeline - Orchestrates the full article enrichment flow
"""

import asyncio
import logging
from typing import List, Dict
from datetime import datetime, timezone

logger = logging.getLogger(__name__)


class DataPipeline:
    def __init__(self, nlp_engine, theme_tracker, risk_engine, knowledge_graph, db):
        self.nlp = nlp_engine
        self.theme_tracker = theme_tracker
        self.risk_engine = risk_engine
        self.knowledge_graph = knowledge_graph
        self.db = db

    async def process_batch(self, articles: List[Dict]):
        """Process a batch of raw articles through the full pipeline"""
        logger.info(f"Processing batch of {len(articles)} articles")

        # Step 1: Clean text
        articles = [self._clean_article(a) for a in articles]

        # Step 2: Language filter (English only for now)
        articles = [a for a in articles if self._is_english(a["raw_text"])]

        # Step 3: AI enrichment (parallelized, with rate limit)
        semaphore = asyncio.Semaphore(5)  # max 5 concurrent LLM calls
        tasks = [self._enrich_article(a, semaphore) for a in articles]
        enriched = await asyncio.gather(*tasks, return_exceptions=True)

        # Step 4: Filter failures, store results
        valid = []
        for i, result in enumerate(enriched):
            if isinstance(result, Exception):
                logger.warning(f"Enrichment failed for article {i}: {result}")
            elif result:
                valid.append(result)

        # Step 5: Persist to DB
        if valid:
            await self.db.save_articles(valid)

        # Step 6: Update theme time-series
        await self.theme_tracker.update(valid)

        # Step 7: Update knowledge graph
        await self.knowledge_graph.ingest(valid)

        # Step 8: Check for risk alerts
        alerts = await self.risk_engine.evaluate_batch(valid)
        if alerts:
            await self.db.save_alerts(alerts)
            logger.info(f"Generated {len(alerts)} risk alerts")

        logger.info(f"Pipeline complete: {len(valid)} articles stored")

    async def _enrich_article(self, article: Dict, semaphore: asyncio.Semaphore) -> Dict:
        """Enrich a single article with AI analysis"""
        async with semaphore:
            analysis = await self.nlp.analyze_article(article)
            return {**article, **analysis}

    def _clean_article(self, article: Dict) -> Dict:
        """Text cleaning: strip HTML, normalize whitespace"""
        import re
        for field in ["title", "summary", "raw_text"]:
            text = article.get(field, "")
            text = re.sub(r'<[^>]+>', ' ', text)        # strip HTML tags
            text = re.sub(r'&[a-z]+;', ' ', text)       # strip HTML entities
            text = re.sub(r'\s+', ' ', text).strip()     # normalize whitespace
            article[field] = text
        return article

    def _is_english(self, text: str) -> bool:
        """Simple English detection heuristic"""
        if not text or len(text) < 20:
            return False
        # Count ASCII alphabetic chars vs total
        ascii_alpha = sum(1 for c in text if c.isascii() and c.isalpha())
        total_alpha = sum(1 for c in text if c.isalpha())
        if total_alpha == 0:
            return False
        return (ascii_alpha / total_alpha) > 0.85
