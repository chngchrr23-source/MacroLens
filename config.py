"""
Configuration for MacroLens
"""

import os
from dataclasses import dataclass, field
from typing import List


@dataclass
class Config:
    # API Keys
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "")
    news_api_key: str = os.getenv("NEWS_API_KEY", "")
    fred_api_key: str = os.getenv("FRED_API_KEY", "")  # Federal Reserve Economic Data

    # Database
    db_path: str = os.getenv("DB_PATH", "data/macrolens.db")
    graph_db_path: str = os.getenv("GRAPH_DB_PATH", "data/knowledge_graph.json")

    # API Server
    api_host: str = os.getenv("API_HOST", "0.0.0.0")
    api_port: int = int(os.getenv("API_PORT", "8000"))

    # Ingestion
    fetch_interval_minutes: int = int(os.getenv("FETCH_INTERVAL", "15"))
    max_articles_per_run: int = int(os.getenv("MAX_ARTICLES", "200"))

    # NLP
    llm_model: str = os.getenv("LLM_MODEL", "gpt-4o-mini")
    embedding_model: str = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
    num_topics: int = int(os.getenv("NUM_TOPICS", "20"))

    # RSS Feeds (Free sources)
    rss_feeds: List[dict] = field(default_factory=lambda: [
        # Central Banks
        {"url": "https://www.federalreserve.gov/feeds/press_all.xml", "source": "Federal Reserve", "category": "central_bank"},
        {"url": "https://www.ecb.europa.eu/rss/press.html", "source": "ECB", "category": "central_bank"},
        {"url": "https://www.bankofengland.co.uk/rss/news", "source": "Bank of England", "category": "central_bank"},

        # Financial News
        {"url": "https://feeds.bloomberg.com/markets/news.rss", "source": "Bloomberg", "category": "financial_news"},
        {"url": "https://www.ft.com/rss/home/uk", "source": "Financial Times", "category": "financial_news"},
        {"url": "https://feeds.reuters.com/reuters/businessNews", "source": "Reuters Business", "category": "financial_news"},
        {"url": "https://feeds.reuters.com/news/wealth", "source": "Reuters Wealth", "category": "financial_news"},
        {"url": "https://www.wsj.com/xml/rss/3_7085.xml", "source": "WSJ Markets", "category": "financial_news"},

        # Economic Data Commentary
        {"url": "https://www.imf.org/en/News/rss", "source": "IMF", "category": "international"},
        {"url": "https://www.worldbank.org/en/news/rss.xml", "source": "World Bank", "category": "international"},

        # Broader News
        {"url": "https://feeds.bbci.co.uk/news/business/rss.xml", "source": "BBC Business", "category": "general"},
        {"url": "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml", "source": "NYT Business", "category": "general"},
    ])

    # Macro Themes to Track
    macro_themes: List[dict] = field(default_factory=lambda: [
        {"id": "inflation", "label": "Inflation", "keywords": ["inflation", "CPI", "PCE", "price level", "cost of living", "price pressure"]},
        {"id": "interest_rates", "label": "Interest Rates", "keywords": ["interest rate", "fed funds", "rate hike", "rate cut", "monetary policy", "basis points"]},
        {"id": "recession", "label": "Recession Risk", "keywords": ["recession", "GDP contraction", "economic slowdown", "downturn", "stagflation"]},
        {"id": "employment", "label": "Employment", "keywords": ["unemployment", "jobs report", "nonfarm payroll", "labor market", "hiring", "layoffs"]},
        {"id": "geopolitics", "label": "Geopolitical Risk", "keywords": ["geopolitical", "war", "sanctions", "trade war", "conflict", "tariff"]},
        {"id": "energy", "label": "Energy & Commodities", "keywords": ["oil price", "energy crisis", "OPEC", "natural gas", "commodity", "crude"]},
        {"id": "credit", "label": "Credit Markets", "keywords": ["credit spread", "corporate bonds", "default", "debt ceiling", "yield curve", "inversion"]},
        {"id": "fx", "label": "Currency / FX", "keywords": ["dollar", "euro", "yen", "exchange rate", "currency", "devaluation", "DXY"]},
        {"id": "equities", "label": "Equity Markets", "keywords": ["stock market", "S&P 500", "equity", "bear market", "bull market", "earnings"]},
        {"id": "china", "label": "China Macro", "keywords": ["China economy", "PBOC", "yuan", "property crisis", "Chinese growth", "Evergrande"]},
        {"id": "fiscal", "label": "Fiscal Policy", "keywords": ["government spending", "deficit", "debt", "fiscal stimulus", "austerity", "budget"]},
        {"id": "banking", "label": "Banking Stability", "keywords": ["bank failure", "banking crisis", "SVB", "liquidity", "deposit", "contagion"]},
    ])
