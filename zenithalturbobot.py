# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Abhinit Pandey - ZenithalTurboBot Open Indexer

import os
import re
import glob
import json
import random
import hashlib
import sqlite3
import urllib.request
import urllib.parse

os.makedirs("data", exist_ok=True)
MAX_SHARD_BYTES = 75 * 1024 * 1024

HEADERS = {"User-Agent": "ZenithalTurboBot/3.0 (https://vercel.app; contact@zenithal.local)"}

def get_url_hash(url):
    return hashlib.blake2b(url.encode("utf-8"), digest_size=8).hexdigest()

def get_turbo_shard():
    shards = sorted(glob.glob("data/zenithal_shard_turbo_*.db"))
    if not shards:
        return "data/zenithal_shard_turbo_001.db"
    latest = shards[-1]
    if os.path.getsize(latest) >= MAX_SHARD_BYTES:
        num = int(re.search(r"(\d+)\.db$", latest).group(1)) + 1
        return f"data/zenithal_shard_turbo_{num:03d}.db"
    return latest

def init_shard(db_path):
    conn = sqlite3.connect(db_path)
    c = conn.cursor()
    c.execute("PRAGMA journal_mode=DELETE;")
    c.execute("""
        CREATE TABLE IF NOT EXISTS pages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url_hash TEXT UNIQUE,
            url TEXT,
            title TEXT,
            snippet TEXT,
            pagerank REAL DEFAULT 1.2
        )
    """)
    c.execute("""
        CREATE VIRTUAL TABLE IF NOT EXISTS inverted_index USING fts5(
            title, snippet, url, content='pages', content_rowid='id', tokenize='porter unicode61'
        )
    """)
    conn.commit()
    return conn

def insert_page(c, url, title, snippet, pr=1.2):
    h = get_url_hash(url)
    c.execute(
        "INSERT OR IGNORE INTO pages (url_hash, url, title, snippet, pagerank) VALUES (?, ?, ?, ?, ?)",
        (h, url, title[:160], snippet[:240], pr)
    )
    if c.rowcount > 0:
        rowid = c.lastrowid
        c.execute(
            "INSERT INTO inverted_index (rowid, title, snippet, url) VALUES (?, ?, ?, ?)",
            (rowid, title[:160], snippet[:240], url)
        )
        return True
    return False

def run_turbobot(target_new=15000):
    db_path = get_turbo_shard()
    conn = init_shard(db_path)
    c = conn.cursor()

    total_docs = c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
    wiki_docs = c.execute("SELECT COUNT(*) FROM pages WHERE url LIKE '%wikipedia.org%'").fetchone()[0]
    added = 0

    # 1. OpenAlex Global & Indian Web/Research Index (95% non-Wikipedia bucket - never blocks GitHub)
    topics = ["india", "technology", "science", "space", "computer", "history", "mathematics", "physics", "energy", "medicine", "news", "economics", "education", "engineering", "ai"]
    random.shuffle(topics)

    for topic in topics:
        if added >= int(target_new * 0.95):
            break
        page_num = random.randint(1, 200)
        api_url = f"https://openalex.org{urllib.parse.quote(topic)}&per-page=200&page={page_num}"
        try:
            req = urllib.request.Request(api_url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=20) as res:
                data = json.loads(res.read().decode("utf-8"))
                for work in data.get("results", []):
                    loc = work.get("primary_location") or {}
                    landing = loc.get("landing_page_url") or work.get("doi") or work.get("id")
                    title = work.get("title") or ""
                    if not landing or not title or not landing.startswith("http"):
                        continue
                    source_name = (loc.get("source") or {}).get("display_name", "Global Web")
                    year = work.get("publication_year", "")
                    snippet = f"{title} — Published via {source_name} ({year}). Indexed by ZenithalTurboBot."
                    if insert_page(c, landing, title, snippet, pr=1.25):
                        added += 1
                        total_docs += 1
            conn.commit()
            print(f"[ZenithalTurboBot] Added: {added:,} | Total in Shard: {total_docs:,}")
        except Exception as e:
            print(f"[ZenithalTurboBot] Topic {topic} skip: {e}")

    # 2. Wikipedia Random Batch (Strictly Capped at <= 5% of Total)
    while added < target_new and (total_docs == 0 or (wiki_docs / total_docs) < 0.05):
        wiki_url = "https://wikipedia.org"
        try:
            req = urllib.request.Request(wiki_url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=15) as res:
                data = json.loads(res.read().decode("utf-8"))
                items = data.get("query", {}).get("random", [])
                if not items:
                    break
                for item in items:
                    if total_docs > 0 and (wiki_docs / total_docs) >= 0.05:
                        break
                    wtitle = item.get("title", "")
                    wurl = f"https://wikipedia.org{urllib.parse.quote(wtitle.replace(' ', '_'))}"
                    wsnippet = f"{wtitle} - Encyclopedia reference article indexed by Zenithal."
                    if insert_page(c, wurl, wtitle, wsnippet, pr=1.15):
                        added += 1
                        total_docs += 1
                        wiki_docs += 1
            conn.commit()
        except Exception:
            break

    conn.close()
    print(f"[ZenithalTurboBot] Finished! Total added this run: {added:,}")

if __name__ == "__main__":
    run_turbobot(target_new=15000)
