"""
Macro Risk Engine - Generates risk chain analysis and alerts
"Higher-than-expected CPI → likely Fed hike → rates volatility ↑"
"""

import logging
from typing import List, Dict, Optional
from datetime import datetime, timezone

logger = logging.getLogger(__name__)

# Hard-coded risk chain rules (rule-based layer)
# These fire when urgency > threshold and theme matches
RISK_RULES = [
    {
        "id": "inflation_fed_hike",
        "trigger_themes": ["inflation"],
        "trigger_keywords": ["higher than expected", "surprise", "beat", "hot", "elevated"],
        "trigger_sentiment": "bearish",  # bad news for bonds
        "risk_chain": "Higher-than-expected inflation print → increased Fed hike probability → rates volatility ↑, equity P/E compression risk",
        "affected_assets": ["rates", "equities", "fx"],
        "severity": "high",
    },
    {
        "id": "recession_risk",
        "trigger_themes": ["recession", "employment"],
        "trigger_keywords": ["contraction", "slowdown", "miss", "weak", "decline"],
        "trigger_sentiment": "bearish",
        "risk_chain": "Weakening growth data → recession risk premium rising → credit spreads widen, equity risk-off rotation",
        "affected_assets": ["credit", "equities", "commodities"],
        "severity": "high",
    },
    {
        "id": "rate_cut_rally",
        "trigger_themes": ["interest_rates"],
        "trigger_keywords": ["cut", "pivot", "pause", "dovish", "easing"],
        "trigger_sentiment": "bullish",
        "risk_chain": "Central bank dovish pivot signal → rate cut expectations rise → bond rally, growth equities outperform, USD weakens",
        "affected_assets": ["rates", "equities", "fx"],
        "severity": "medium",
    },
    {
        "id": "geopolitical_shock",
        "trigger_themes": ["geopolitics"],
        "trigger_keywords": ["escalation", "conflict", "attack", "sanction", "war"],
        "trigger_sentiment": "bearish",
        "risk_chain": "Geopolitical escalation → risk-off sentiment → commodity spike, safe-haven flows to USD/gold, EM sell-off",
        "affected_assets": ["commodities", "fx", "equities"],
        "severity": "high",
    },
    {
        "id": "energy_inflation_spiral",
        "trigger_themes": ["energy", "inflation"],
        "trigger_keywords": ["surge", "spike", "supply cut", "OPEC"],
        "trigger_sentiment": "bearish",
        "risk_chain": "Energy price surge → secondary inflation pass-through → central bank policy dilemma (growth vs inflation)",
        "affected_assets": ["commodities", "rates", "equities"],
        "severity": "high",
    },
    {
        "id": "banking_contagion",
        "trigger_themes": ["banking", "credit"],
        "trigger_keywords": ["bank", "failure", "collapse", "contagion", "liquidity"],
        "trigger_sentiment": "bearish",
        "risk_chain": "Banking stress signal → credit tightening risk → systemic contagion fears, flight to quality, IG credit outperforms HY",
        "affected_assets": ["credit", "equities", "fx"],
        "severity": "critical",
    },
    {
        "id": "china_slowdown",
        "trigger_themes": ["china"],
        "trigger_keywords": ["slowdown", "contraction", "property", "default", "PBOC"],
        "trigger_sentiment": "bearish",
        "risk_chain": "China growth disappointment → commodities demand decline (AUD, CLP), EM contagion risk, global trade slowdown",
        "affected_assets": ["commodities", "equities", "fx"],
        "severity": "medium",
    },
]


class MacroRiskEngine:
    def __init__(self, nlp_engine):
        self.nlp = nlp_engine
        self.alert_history = set()

    async def evaluate_batch(self, articles: List[Dict]) -> List[Dict]:
        """Evaluate a batch of articles for risk alerts"""
        alerts = []
        for article in articles:
            urgency = article.get("urgency", 0)
            if urgency < 0.5:
                continue  # Only process high-urgency articles

            article_alerts = self._apply_rules(article)
            # Use LLM risk implication if available
            llm_risk = article.get("risk_implication")
            if llm_risk and urgency >= 0.7:
                article_alerts.append({
                    "source": "llm",
                    "risk_chain": llm_risk,
                    "severity": "high" if urgency >= 0.8 else "medium",
                    "article_id": article.get("id"),
                    "article_title": article.get("title", ""),
                    "themes": article.get("themes", []),
                    "affected_assets": article.get("entities", {}).get("asset_classes", []),
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                })

            alerts.extend(article_alerts)

        # Deduplicate
        unique_alerts = []
        for alert in alerts:
            key = f"{alert.get('id', alert.get('source', ''))}-{alert.get('article_id', '')}"
            if key not in self.alert_history:
                self.alert_history.add(key)
                unique_alerts.append(alert)

        return unique_alerts

    def _apply_rules(self, article: Dict) -> List[Dict]:
        """Apply hard-coded risk rules"""
        alerts = []
        text = (article.get("title", "") + " " + article.get("summary", "")).lower()
        article_themes = set(article.get("themes", []))

        for rule in RISK_RULES:
            # Check theme overlap
            if not article_themes.intersection(set(rule["trigger_themes"])):
                continue
            # Check keyword match
            if not any(kw in text for kw in rule["trigger_keywords"]):
                continue

            alerts.append({
                "id": rule["id"],
                "source": "rules",
                "risk_chain": rule["risk_chain"],
                "severity": rule["severity"],
                "article_id": article.get("id"),
                "article_title": article.get("title", ""),
                "themes": rule["trigger_themes"],
                "affected_assets": rule["affected_assets"],
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })

        return alerts

    def get_risk_matrix(self) -> List[Dict]:
        """Return static risk chain matrix for dashboard display"""
        return [
            {
                "scenario": "US Inflation Surprise",
                "trigger": "CPI/PCE beats expectations",
                "chain": "Fed hawkish repricing → yield curve steepening → USD strength, equity multiples compress",
                "assets": ["USD ↑", "Rates ↑", "Equities ↓", "Gold mixed"],
                "probability": "medium",
            },
            {
                "scenario": "Global Recession Signal",
                "trigger": "PMI contraction across G10",
                "chain": "Growth scare → risk-off → credit spreads widen, commodities fall, safe havens bid",
                "assets": ["USD ↑", "Gold ↑", "Commodities ↓", "HY Credit ↓"],
                "probability": "medium",
            },
            {
                "scenario": "Central Bank Pivot",
                "trigger": "Fed/ECB dovish shift",
                "chain": "Rate cut pricing → yield drop → bond rally, growth stocks outperform, EM inflows",
                "assets": ["Bonds ↑", "Growth Equities ↑", "USD ↓", "EM ↑"],
                "probability": "low",
            },
            {
                "scenario": "Geopolitical Escalation",
                "trigger": "Armed conflict / major sanctions",
                "chain": "Risk premium spike → commodities up, equities down, EM pressure, safe-haven inflows",
                "assets": ["Oil ↑", "Gold ↑", "Equities ↓", "EM FX ↓"],
                "probability": "low",
            },
        ]
