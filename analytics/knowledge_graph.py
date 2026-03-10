"""
Knowledge Graph - Links events, entities, and themes across regions/asset classes
"""

import json
import logging
from typing import List, Dict, Set, Tuple
from datetime import datetime, timezone
from collections import defaultdict

logger = logging.getLogger(__name__)


class KnowledgeGraph:
    def __init__(self, db):
        self.db = db
        # In-memory graph: nodes and edges
        self.nodes: Dict[str, Dict] = {}
        self.edges: List[Dict] = []

    async def ingest(self, articles: List[Dict]):
        """Build/update knowledge graph from enriched articles"""
        for article in articles:
            entities = article.get("entities", {})
            themes = article.get("themes", [])
            article_id = article.get("id", "")

            # Add article as a node
            self.nodes[article_id] = {
                "id": article_id,
                "type": "article",
                "label": article.get("title", "")[:80],
                "source": article.get("source", ""),
                "timestamp": article.get("published_at", ""),
                "themes": themes,
                "sentiment": article.get("sentiment", 0),
            }

            # Add entity nodes and link to article
            for country in entities.get("countries", []):
                node_id = f"country:{country}"
                self._upsert_node(node_id, "country", country)
                self._add_edge(article_id, node_id, "mentions_country")

            for cb in entities.get("central_banks", []):
                node_id = f"central_bank:{cb}"
                self._upsert_node(node_id, "central_bank", cb)
                self._add_edge(article_id, node_id, "mentions_institution")

            for asset in entities.get("asset_classes", []):
                node_id = f"asset:{asset}"
                self._upsert_node(node_id, "asset_class", asset)
                self._add_edge(article_id, node_id, "impacts_asset")

            for theme_id in themes:
                node_id = f"theme:{theme_id}"
                self._upsert_node(node_id, "theme", theme_id)
                self._add_edge(article_id, node_id, "tagged_theme")

        # Persist
        await self.db.save_graph_snapshot(self.to_dict())

    def _upsert_node(self, node_id: str, node_type: str, label: str):
        if node_id not in self.nodes:
            self.nodes[node_id] = {
                "id": node_id,
                "type": node_type,
                "label": label,
                "count": 0
            }
        self.nodes[node_id]["count"] = self.nodes[node_id].get("count", 0) + 1

    def _add_edge(self, source: str, target: str, relation: str):
        self.edges.append({
            "source": source,
            "target": target,
            "relation": relation,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })

    def get_related_articles(self, article_id: str, max_results: int = 10) -> List[str]:
        """Find articles related to a given article via shared entities/themes"""
        # Find all nodes connected to this article
        connected_nodes = {
            e["target"] for e in self.edges
            if e["source"] == article_id and e["relation"] in ["tagged_theme", "mentions_country"]
        }
        # Find articles sharing those nodes
        related_article_ids = defaultdict(int)
        for edge in self.edges:
            if edge["target"] in connected_nodes and edge["source"] != article_id:
                related_article_ids[edge["source"]] += 1
        return sorted(related_article_ids, key=related_article_ids.get, reverse=True)[:max_results]

    def get_entity_connections(self, entity_id: str) -> Dict:
        """Get all connections for a specific entity"""
        connected = []
        for edge in self.edges:
            if edge["target"] == entity_id:
                article_node = self.nodes.get(edge["source"], {})
                if article_node.get("type") == "article":
                    connected.append(article_node)
        return {
            "entity": self.nodes.get(entity_id, {}),
            "articles": connected[-20:]  # Most recent 20
        }

    def get_cross_theme_connections(self) -> List[Dict]:
        """Find themes that frequently co-occur (cross-asset linkages)"""
        co_occurrence = defaultdict(int)
        article_themes = {}
        for node_id, node in self.nodes.items():
            if node.get("type") == "article":
                article_themes[node_id] = node.get("themes", [])

        for themes in article_themes.values():
            for i, t1 in enumerate(themes):
                for t2 in themes[i+1:]:
                    pair = tuple(sorted([t1, t2]))
                    co_occurrence[pair] += 1

        return [
            {"theme_a": k[0], "theme_b": k[1], "co_count": v}
            for k, v in sorted(co_occurrence.items(), key=lambda x: -x[1])[:15]
        ]

    def to_dict(self) -> Dict:
        """Serialize graph for storage"""
        return {
            "nodes": list(self.nodes.values())[-500:],  # Keep recent 500
            "edges": self.edges[-2000:],
        }

    def get_summary(self) -> Dict:
        """Summary stats for the graph"""
        type_counts = defaultdict(int)
        for node in self.nodes.values():
            type_counts[node["type"]] += 1
        return {
            "total_nodes": len(self.nodes),
            "total_edges": len(self.edges),
            "node_types": dict(type_counts),
            "cross_theme_links": self.get_cross_theme_connections()[:5]
        }
