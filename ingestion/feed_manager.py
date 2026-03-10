"""
Feed Manager - Handles RSS ingestion and news API polling
"""

import asyncio
import aiohttp
import feedparser
import logging
from datetime import datetime, timezone
from typing import List, Dict, Optional
import hashlib

logger = logging.getLogger(__name__)


class FeedManager:
    def __init__(self, config, pipeline):
        self.config = config
        self.pipeline = pipeline
        self.seen_hashes: set = set()

    async def start(self):
        """Main ingestion loop"""
        logger.info(f"Feed manager starting. Polling every {self.config.fetch_interval_minutes} minutes.")
        while True:
            try:
                articles = await self.fetch_all_feeds()
                new_articles = self._deduplicate(articles)
                logger.info(f"Fetched {len(articles)} articles, {len(new_articles)} are new")
                if new_articles:
                    await self.pipeline.process_batch(new_articles)
            except Exception as e:
                logger.error(f"Feed manager error: {e}", exc_info=True)
            await asyncio.sleep(self.config.fetch_interval_minutes * 60)

    async def fetch_all_feeds(self) -> List[Dict]:
        """Fetch all RSS feeds concurrently"""
        tasks = [self._fetch_rss(feed) for feed in self.config.rss_feeds]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        articles = []
        for result in results:
            if isinstance(result, list):
                articles.extend(result)
            elif isinstance(result, Exception):
                logger.warning(f"Feed fetch error: {result}")
        return articles

    async def _fetch_rss(self, feed_config: dict) -> List[Dict]:
        """Fetch and parse a single RSS feed"""
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15)) as session:
                async with session.get(feed_config["url"]) as response:
                    content = await response.text()

            parsed = feedparser.parse(content)
            articles = []

            for entry in parsed.entries[:50]:  # cap per feed
                article = {
                    "title": entry.get("title", ""),
                    "summary": entry.get("summary", entry.get("description", "")),
                    "url": entry.get("link", ""),
                    "source": feed_config["source"],
                    "category": feed_config["category"],
                    "published_at": self._parse_date(entry),
                    "raw_text": f"{entry.get('title', '')} {entry.get('summary', '')}",
                }
                if article["title"] and article["url"]:
                    articles.append(article)

            return articles

        except Exception as e:
            logger.warning(f"Failed to fetch {feed_config['url']}: {e}")
            return []

    def _parse_date(self, entry) -> str:
        """Parse published date from feed entry"""
        if hasattr(entry, 'published_parsed') and entry.published_parsed:
            try:
                dt = datetime(*entry.published_parsed[:6], tzinfo=timezone.utc)
                return dt.isoformat()
            except Exception:
                pass
        return datetime.now(timezone.utc).isoformat()

    def _deduplicate(self, articles: List[Dict]) -> List[Dict]:
        """Remove already-seen articles using URL hash"""
        new_articles = []
        for article in articles:
            h = hashlib.md5(article["url"].encode()).hexdigest()
            if h not in self.seen_hashes:
                self.seen_hashes.add(h)
                article["id"] = h
                new_articles.append(article)
        # Limit memory growth
        if len(self.seen_hashes) > 50000:
            self.seen_hashes = set(list(self.seen_hashes)[-25000:])
        return new_articles
