# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Abhinit Pandey - ZenithalTurboBot Mass Indexer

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
MAX_SHARD_BYTES = 75 * 1024 * 1024  # 75 MB per shard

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
            pagerank REAL DEFAULT 1.0
        )
    """)
    c.execute("""
        CREATE VIRTUAL TABLE IF NOT EXISTS inverted_index USING fts5(
            title, snippet, url, content='pages', content_rowid='id', tokenize='porter unicode61'
        )
    """)
    conn.commit()
    return conn

def get_latest_cc_index():
    req = urllib.request.Request("https://commoncrawl.org", headers={"User-Agent": "ZenithalTurboBot/1.0"})
    with urllib.request.urlopen(req, timeout=15) as res:
        return json.loads(res.read().decode("utf-8"))[0]["id"]

def run_turbobot(target_new_pages=20000):
    db_path = get_turbo_shard()
    conn = init_shard(db_path)
    c = conn.cursor()

    total_docs = c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
    cc_id = get_latest_cc_index()

    # 95% Global & Indian Web + 5% Wikipedia
    buckets = [
        ("*.in/*", 1900),
        ("*.org/*", 1900),
        ("*.edu/*", 1900),
        ("*.com/*", 1900),
        ("*.gov.in/*", 1900),
        ("en.wikipedia.org/*", 500)
    ]

    added = 0
    for _ in range(2):
        if added >= target_new_pages:
            break
        for pattern, limit in buckets:
            if os.path.exists(db_path) and os.path.getsize(db_path) >= MAX_SHARD_BYTES:
                conn.commit()
                conn.close()
                db_path = get_turbo_shard()
                conn = init_shard(db_path)
                c = conn.cursor()

            page_num = random.randint(0, 800)
            api_url = f"https://commoncrawl.org{cc_id}-index?url={urllib.parse.quote(pattern)}&output=json&limit={limit}&page={page_num}"
            try:
                req = urllib.request.Request(api_url, headers={"User-Agent": "ZenithalTurboBot/1.0"})
                with urllib.request.urlopen(req, timeout=25) as res:
                    lines = res.read().decode("utf-8", errors="ignore").strip().split("\n")
                    for line in lines:
                        if not line:
                            continue
                        rec = json.loads(line)
                        if rec.get("status") != "200":
                            continue
                        url = rec.get("url", "")
                        if not url or len(url) > 220:
                            continue

                        h = get_url_hash(url)
                        host = url.replace("https://", "").replace("http://", "").split("/")[0]
                        slug = " ".join(url.split("/")[3:]).replace("-", " ").replace("_", " ").replace(".html", "").strip()
                        title = (f"{slug[:90].title()} - {host}" if slug else host)[:160]
                        snippet = f"Global web document indexed from {host}: {slug[:150]}"

                        c.execute(
                            "INSERT OR IGNORE INTO pages (url_hash, url, title, snippet, pagerank) VALUES (?, ?, ?, ?, ?)",
                            (h, url, title, snippet, 1.15)
                        )
                        if c.rowcount > 0:
                            rowid = c.lastrowid
                            c.execute(
                                "INSERT INTO inverted_index (rowid, title, snippet, url) VALUES (?, ?, ?, ?)",
                                (rowid, title, snippet, url)
                            )
                            added += 1
                            total_docs += 1
                conn.commit()
                print(f"[ZenithalTurboBot] Shard: {db_path} | Added this run: {added:,} | Total in Shard: {total_docs:,}")
            except Exception as e:
                print(f"[ZenithalTurboBot] Skipping slice {pattern}: {e}")

    conn.close()

if __name__ == "__main__":
    run_turbobot(target_new_pages=20000)
