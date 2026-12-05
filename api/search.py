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

        if not q:
            self._send_json({"results": []})
            return
        all_results = []
        words = [w.strip('"') for w in q.split() if w.strip('"')]
        and_q = " AND ".join(f'"{w}"*' for w in words)
        or_q = " OR ".join(f'"{w}"*' for w in words)

        sql = """
            SELECT pages.url, pages.title, pages.snippet, pages.pagerank,
                   (bm25(inverted_index) * -1.0) * pages.pagerank AS rank_score
            FROM inverted_index
            JOIN pages ON pages.id = inverted_index.rowid
            WHERE inverted_index MATCH ?
            ORDER BY rank_score DESC
            LIMIT 15
        """
        for shard in shards:
            try:
                conn = sqlite3.connect(shard)
                conn.row_factory = sqlite3.Row
                rows = conn.execute(sql, (and_q,)).fetchall() or conn.execute(sql, (or_q,)).fetchall()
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
