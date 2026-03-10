"""
seed_demo.py - Populate the database with realistic demo data for presentation
Run: python seed_demo.py
"""

import asyncio
import json
import random
import hashlib
from datetime import datetime, timezone, timedelta
from config import Config
from storage.database import Database

config = Config()

DEMO_ARTICLES = [
    # Inflation theme
    {"title": "US CPI beats expectations at 3.8%, Fed rate cut timing questioned", "source": "Reuters", "category": "financial_news", "themes": ["inflation", "interest_rates"], "sentiment": -0.6, "urgency": 0.9, "risk_implication": "Higher-than-expected CPI → Fed likely to delay rate cuts → short-end yields rise, USD strengthens, equity multiple compression risk", "event_type": "data_release"},
    {"title": "PCE inflation shows sticky services prices, hawkish Fed signals ahead", "source": "Bloomberg", "category": "financial_news", "themes": ["inflation", "interest_rates"], "sentiment": -0.5, "urgency": 0.8, "risk_implication": None, "event_type": "data_release"},
    {"title": "UK CPI falls to 2.3%, Bank of England seen cutting in August", "source": "Financial Times", "category": "financial_news", "themes": ["inflation", "interest_rates"], "sentiment": 0.6, "urgency": 0.7, "risk_implication": "UK disinflation → BoE June/August cut on table → GBP may weaken, gilts rally", "event_type": "data_release"},
    {"title": "Eurozone inflation dips below 2.4%, ECB cut likely in June", "source": "Reuters", "category": "financial_news", "themes": ["inflation", "interest_rates"], "sentiment": 0.5, "urgency": 0.75, "risk_implication": None, "event_type": "data_release"},

    # Interest rates
    {"title": "Federal Reserve holds rates steady, signals 'higher for longer' stance", "source": "Federal Reserve", "category": "central_bank", "themes": ["interest_rates", "inflation"], "sentiment": -0.3, "urgency": 0.85, "risk_implication": "Fed hawkish hold → rate cut expectations pushed to Q4 → real yields rise, growth stocks under pressure", "event_type": "central_bank"},
    {"title": "ECB cuts rates by 25bps in first move since 2019, more cuts ahead", "source": "ECB", "category": "central_bank", "themes": ["interest_rates"], "sentiment": 0.5, "urgency": 0.9, "risk_implication": "ECB dovish pivot → Euro area bonds rally, EUR weakness, equity risk appetite improves", "event_type": "central_bank"},
    {"title": "Bank of Japan ends negative rate era, yen surges on surprise hike", "source": "Bloomberg", "category": "financial_news", "themes": ["interest_rates", "fx"], "sentiment": 0.2, "urgency": 0.95, "risk_implication": "BOJ hike → yen carry trade unwind risk → JPY strength, global volatility spike, EM impact", "event_type": "central_bank"},

    # Geopolitics
    {"title": "US-China trade tensions escalate, new tariffs on EV imports announced", "source": "Reuters", "category": "financial_news", "themes": ["geopolitics", "equities", "china"], "sentiment": -0.7, "urgency": 0.8, "risk_implication": "Trade war escalation → supply chain disruption → auto sector selloff, inflation pass-through risk", "event_type": "geopolitical"},
    {"title": "Middle East conflict broadens, oil supply route concerns emerge", "source": "Financial Times", "category": "financial_news", "themes": ["geopolitics", "energy"], "sentiment": -0.8, "urgency": 0.85, "risk_implication": "Geopolitical risk premium → oil spike → stagflation scenario risk, EM current account pressure", "event_type": "geopolitical"},
    {"title": "NATO summit: defense spending pledges rise amid eastern Europe tensions", "source": "BBC Business", "category": "general", "themes": ["geopolitics", "fiscal"], "sentiment": -0.4, "urgency": 0.5, "risk_implication": None, "event_type": "geopolitical"},

    # Recession / Employment
    {"title": "US nonfarm payrolls miss by 80k, unemployment ticks to 4.1%", "source": "Bloomberg", "category": "financial_news", "themes": ["employment", "recession"], "sentiment": -0.6, "urgency": 0.85, "risk_implication": "Labor market softening → recession probability rising → credit spreads widen, defensive rotation", "event_type": "data_release"},
    {"title": "Global PMI composite falls to 48.7, contraction territory entered", "source": "Reuters", "category": "financial_news", "themes": ["recession", "equities"], "sentiment": -0.7, "urgency": 0.8, "risk_implication": "PMI contraction → earnings revision risk → equity bear case strengthens", "event_type": "data_release"},
    {"title": "Germany enters technical recession with second consecutive GDP decline", "source": "Financial Times", "category": "financial_news", "themes": ["recession", "fiscal"], "sentiment": -0.75, "urgency": 0.75, "risk_implication": "German recession → ECB faster easing, EUR weakness, European industrial weakness", "event_type": "data_release"},
    {"title": "US job openings hit 3-year low as labor market normalisation continues", "source": "WSJ Markets", "category": "financial_news", "themes": ["employment"], "sentiment": -0.3, "urgency": 0.6, "risk_implication": None, "event_type": "data_release"},

    # Energy
    {"title": "OPEC+ extends production cuts into Q3, Brent crude jumps 4%", "source": "Reuters", "category": "financial_news", "themes": ["energy", "inflation"], "sentiment": -0.4, "urgency": 0.75, "risk_implication": "Supply cut extension → energy price floor → secondary inflation, EM oil importers pressure", "event_type": "geopolitical"},
    {"title": "US strategic petroleum reserve at 40-year low, replenishment begins", "source": "Bloomberg", "category": "financial_news", "themes": ["energy"], "sentiment": 0.0, "urgency": 0.5, "risk_implication": None, "event_type": "commentary"},

    # Credit / Banking
    {"title": "High-yield credit spreads widen to 450bps, distress signals emerging", "source": "Bloomberg", "category": "financial_news", "themes": ["credit", "recession"], "sentiment": -0.7, "urgency": 0.8, "risk_implication": "Credit spread widening → tightening financial conditions → leveraged loan stress, M&A slowdown", "event_type": "data_release"},
    {"title": "US regional bank sector under pressure as commercial real estate losses mount", "source": "Financial Times", "category": "financial_news", "themes": ["banking", "credit"], "sentiment": -0.75, "urgency": 0.85, "risk_implication": "CRE credit losses → regional bank capital concerns → lending tightening, economic drag", "event_type": "corporate"},

    # FX
    {"title": "Dollar index breaks above 106, EM currencies under pressure", "source": "Reuters", "category": "financial_news", "themes": ["fx", "equities"], "sentiment": -0.4, "urgency": 0.65, "risk_implication": "USD strength → EM capital outflows → EM rate hikes, growth headwinds in Asia/LATAM", "event_type": "data_release"},
    {"title": "China yuan hits 7.30 vs dollar as PBOC struggles to defend level", "source": "Bloomberg", "category": "financial_news", "themes": ["china", "fx"], "sentiment": -0.6, "urgency": 0.75, "risk_implication": "CNY weakness → capital flight fears → Asian FX contagion, commodity currency weakness", "event_type": "data_release"},

    # China
    {"title": "China property sector default risk re-emerges, Country Garden restructuring stalls", "source": "Financial Times", "category": "financial_news", "themes": ["china", "credit", "equities"], "sentiment": -0.8, "urgency": 0.8, "risk_implication": "China property distress → commodity demand slowdown, EM contagion, risk-off in Asia equities", "event_type": "corporate"},
    {"title": "PBOC cuts reserve requirement ratio by 50bps, stimulus signals", "source": "Reuters", "category": "financial_news", "themes": ["china", "interest_rates"], "sentiment": 0.5, "urgency": 0.7, "risk_implication": None, "event_type": "central_bank"},

    # Equities
    {"title": "S&P 500 hits all-time high on AI-driven earnings beats from mega-cap tech", "source": "Bloomberg", "category": "financial_news", "themes": ["equities"], "sentiment": 0.8, "urgency": 0.6, "risk_implication": None, "event_type": "corporate"},
    {"title": "Equity market concentration risk flashes red: top 10 stocks = 36% of S&P 500", "source": "Financial Times", "category": "financial_news", "themes": ["equities", "credit"], "sentiment": -0.3, "urgency": 0.5, "risk_implication": None, "event_type": "commentary"},
]

SOURCES = ["Reuters", "Bloomberg", "Financial Times", "Federal Reserve", "ECB", "Bank of England", "WSJ Markets", "BBC Business", "NYT Business", "IMF", "World Bank"]
ENTITIES_MAP = {
    "inflation": {"countries": ["United States", "United Kingdom", "Eurozone"], "central_banks": ["Federal Reserve", "ECB"], "asset_classes": ["bonds", "fx"], "indicators": ["CPI", "PCE", "PPI"]},
    "interest_rates": {"countries": ["United States"], "central_banks": ["Federal Reserve", "ECB", "Bank of Japan"], "asset_classes": ["bonds", "rates", "fx"], "indicators": ["Fed Funds Rate", "yield curve"]},
    "geopolitics": {"countries": ["China", "Russia", "United States", "Ukraine"], "central_banks": [], "asset_classes": ["commodities", "equities", "fx"], "indicators": []},
    "employment": {"countries": ["United States"], "central_banks": ["Federal Reserve"], "asset_classes": ["equities", "bonds"], "indicators": ["NFP", "unemployment rate", "JOLTS"]},
    "recession": {"countries": ["United States", "Germany", "United Kingdom"], "central_banks": [], "asset_classes": ["equities", "credit", "bonds"], "indicators": ["GDP", "PMI"]},
    "energy": {"countries": ["Saudi Arabia", "Russia", "United States"], "central_banks": [], "asset_classes": ["commodities"], "indicators": ["Brent crude", "WTI", "natural gas"]},
    "credit": {"countries": ["United States"], "central_banks": ["Federal Reserve"], "asset_classes": ["credit", "bonds"], "indicators": ["credit spreads", "yield curve", "HY index"]},
    "fx": {"countries": ["United States", "Japan", "China", "Eurozone"], "central_banks": ["Federal Reserve", "BOJ", "PBOC"], "asset_classes": ["fx"], "indicators": ["DXY", "EURUSD", "USDJPY"]},
    "equities": {"countries": ["United States"], "central_banks": [], "asset_classes": ["equities"], "indicators": ["S&P 500", "VIX", "earnings"]},
    "china": {"countries": ["China"], "central_banks": ["PBOC"], "asset_classes": ["equities", "commodities", "fx"], "indicators": ["PMI", "yuan", "GDP"]},
    "fiscal": {"countries": ["United States", "Germany"], "central_banks": [], "asset_classes": ["bonds"], "indicators": ["deficit", "debt-to-GDP"]},
    "banking": {"countries": ["United States"], "central_banks": ["Federal Reserve"], "asset_classes": ["equities", "credit"], "indicators": ["CRE exposure", "deposit flows"]},
}


async def seed():
    db = Database(config)
    await db.initialize()
    print("Seeding demo articles...")

    now = datetime.now(timezone.utc)
    articles_to_save = []
    ts_records = []

    for i, article_tpl in enumerate(DEMO_ARTICLES):
        # Spread articles over past 30 days with some clustering
        hours_ago = random.randint(0, 30 * 24)
        pub_time = now - timedelta(hours=hours_ago)

        article_id = hashlib.md5(f"{article_tpl['title']}{i}".encode()).hexdigest()

        # Get entities for primary theme
        primary_theme = article_tpl["themes"][0] if article_tpl["themes"] else "commentary"
        entities = ENTITIES_MAP.get(primary_theme, {"countries": [], "central_banks": [], "asset_classes": [], "indicators": []})

        article = {
            "id": article_id,
            "title": article_tpl["title"],
            "summary": article_tpl["title"],  # Use title as summary for demo
            "url": f"https://example.com/article/{article_id}",
            "source": article_tpl["source"],
            "category": article_tpl["category"],
            "published_at": pub_time.isoformat(),
            "themes": article_tpl["themes"],
            "sentiment": article_tpl["sentiment"],
            "sentiment_label": "bearish" if article_tpl["sentiment"] < -0.2 else "bullish" if article_tpl["sentiment"] > 0.2 else "neutral",
            "urgency": article_tpl["urgency"],
            "entities": entities,
            "risk_implication": article_tpl.get("risk_implication"),
            "key_quote": None,
            "event_type": article_tpl.get("event_type", "commentary"),
        }
        articles_to_save.append(article)

        # Generate multiple time-series points
        for j in range(random.randint(2, 5)):
            ts_time = pub_time + timedelta(hours=j * 3)
            for theme_id in article_tpl["themes"]:
                ts_records.append({
                    "theme_id": theme_id,
                    "timestamp": ts_time.isoformat(),
                    "article_count": random.randint(1, 4),
                    "avg_sentiment": article_tpl["sentiment"] + random.uniform(-0.1, 0.1),
                    "avg_urgency": article_tpl["urgency"] + random.uniform(-0.1, 0.1),
                })

    await db.save_articles(articles_to_save)
    await db.save_theme_timeseries(ts_records)
    print(f"✓ Seeded {len(articles_to_save)} articles and {len(ts_records)} time-series records")

    # Seed a few alerts
    sample_alerts = [
        {
            "id": "inflation_fed_hike",
            "source": "rules",
            "risk_chain": "Higher-than-expected CPI → Fed rate cut timeline pushed further out → US Treasury yields rise, USD strengthens, equity P/E multiples compress",
            "severity": "high",
            "article_id": hashlib.md5(b"US CPI beats expectations0").hexdigest(),
            "article_title": "US CPI beats expectations at 3.8%, Fed rate cut timing questioned",
            "themes": ["inflation", "interest_rates"],
            "affected_assets": ["rates", "equities", "fx"],
            "timestamp": (now - timedelta(hours=2)).isoformat(),
        },
        {
            "id": "banking_contagion",
            "source": "rules",
            "risk_chain": "US regional bank CRE losses → credit tightening risk → broader systemic concerns, flight to quality, HY credit spreads widen",
            "severity": "critical",
            "article_id": hashlib.md5(b"US regional bank sector under pressure17").hexdigest(),
            "article_title": "US regional bank sector under pressure as commercial real estate losses mount",
            "themes": ["banking", "credit"],
            "affected_assets": ["credit", "equities"],
            "timestamp": (now - timedelta(hours=5)).isoformat(),
        },
        {
            "id": "geopolitical_shock",
            "source": "rules",
            "risk_chain": "Middle East conflict broadens → oil supply route risk → energy price spike, secondary inflation, risk-off across EM assets",
            "severity": "high",
            "article_id": hashlib.md5(b"Middle East conflict broadens8").hexdigest(),
            "article_title": "Middle East conflict broadens, oil supply route concerns emerge",
            "themes": ["geopolitics", "energy"],
            "affected_assets": ["commodities", "fx", "equities"],
            "timestamp": (now - timedelta(hours=8)).isoformat(),
        },
    ]
    await db.save_alerts(sample_alerts)
    print(f"✓ Seeded {len(sample_alerts)} risk alerts")
    print("\nDemo data ready! Run the API server with: python main.py")


if __name__ == "__main__":
    asyncio.run(seed())
