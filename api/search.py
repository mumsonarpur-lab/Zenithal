# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Abhinit Pandey - Zenithal Search API

import os
import glob
import json
import sqlite3
from http.server import BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        params = parse_qs(parsed.query)
        action = params.get("action", ["search"])[0]
        q = params.get("q", [""])[0].strip()

        shards = sorted(glob.glob("data/zenithal_shard_*.db"))

        # 1. Count total pages across ALL shards
        if action == "count":
            total_pages = 0
            for shard in shards:
                try:
                    conn = sqlite3.connect(shard)
                    total_pages += conn.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
                    conn.close()
                except Exception:
                    pass
            self._send_json({"total_pages": total_pages, "shards": len(shards)})
            return

        # 2. Search across ALL shards using Inverted Index + PageRank
        if not q:
            self._send_json({"results": []})
            return

        all_results = []
        clean_q = q.replace('"', '""')

        for shard in shards:
            try:
                conn = sqlite3.connect(shard)
                conn.row_factory = sqlite3.Row
                sql = """
                    SELECT pages.url, pages.title, pages.snippet, pages.pagerank,
                           (bm25(inverted_index) * -1.0) * pages.pagerank AS rank_score
                    FROM inverted_index
                    JOIN pages ON pages.id = inverted_index.rowid
                    WHERE inverted_index MATCH ?
                    ORDER BY rank_score DESC
                    LIMIT 15
                """
                rows = conn.execute(sql, (f'"{clean_q}"*',)).fetchall()
                all_results.extend([dict(r) for r in rows])
                conn.close()
            except Exception:
                pass

        all_results.sort(key=lambda x: x.get("rank_score", 0), reverse=True)
        self._send_json({"query": q, "results": all_results[:20]})

    def _send_json(self, payload):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode("utf-8"))
