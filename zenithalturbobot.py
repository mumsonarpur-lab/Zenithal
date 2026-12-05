# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Abhinit Pandey - ZenithalTurboBot Mass Sitemap Indexer

import os
import re
import glob
import gzip
import random
import hashlib
import sqlite3
import urllib.request
import xml.etree.ElementTree as ET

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

def fetch_sitemap_urls(sitemap_url, max_urls=5000):
    urls = []
    try:
        req = urllib.request.Request(sitemap_url, headers={"User-Agent": "ZenithalTurboBot/2.0"})
        with urllib.request.urlopen(req, timeout=15) as res:
            raw = res.read()
            if sitemap_url.endswith(".gz"):
                raw = gzip.decompress(raw)
            root = ET.fromstring(raw)
            for elem in root.iter():
                if elem.tag.endswith("loc") and elem.text:
                    loc = elem.text.strip()
                    if loc.endswith(".xml") or loc.endswith(".xml.gz"):
                        if len(urls) < max_urls:
                            urls.extend(fetch_sitemap_urls(loc, max_urls - len(urls)))
                    else:
                        urls.append(loc)
                        if len(urls) >= max_urls:
                            break
    except Exception as e:
        print(f"[ZenithalTurboBot] Sitemap skip {sitemap_url}: {e}")
    return urls

def run_turbobot():
    db_path = get_turbo_shard()
    conn = init_shard(db_path)
    c = conn.cursor()

    total_docs = c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
    wiki_docs = c.execute("SELECT COUNT(*) FROM pages WHERE url LIKE '%wikipedia.org%'").fetchone()[0]

    # Major Global & Indian Sitemaps (95% Web + 5% Wikipedia)
    sitemaps = [
        "https://ndtv.com",
        "https://indiatimes.com",
        "https://thehindu.com",
        "https://indianexpress.com",
        "https://bbc.com",
        "https://techcrunch.com",
        "https://isro.gov.in",
        "https://geeksforgeeks.org",
        "https://wikipedia.org"
    ]
    random.shuffle(sitemaps)

    added = 0
    for sm in sitemaps:
        if added >= 15000:
            break
        found_urls = fetch_sitemap_urls(sm, max_urls=4000)
        for url in found_urls:
            if len(url) > 220 or not url.startswith("http"):
                continue
            if "wikipedia.org" in url and total_docs > 0 and (wiki_docs / total_docs) >= 0.05:
                continue

            if os.path.exists(db_path) and os.path.getsize(db_path) >= MAX_SHARD_BYTES:
                conn.commit()
                conn.close()
                db_path = get_turbo_shard()
                conn = init_shard(db_path)
                c = conn.cursor()

            h = get_url_hash(url)
            host = url.replace("https://", "").replace("http://", "").split("/")[0]
            slug = " ".join(url.split("/")[3:]).replace("-", " ").replace("_", " ").replace(".html", "").strip()
            title = (f"{slug[:90].title()} - {host}" if slug else host)[:160]
            snippet = f"Indexed web page from {host}: {slug[:150]}"

            c.execute(
                "INSERT OR IGNORE INTO pages (url_hash, url, title, snippet, pagerank) VALUES (?, ?, ?, ?, ?)",
                (h, url, title, snippet, 1.2)
            )
            if c.rowcount > 0:
                rowid = c.lastrowid
                c.execute(
                    "INSERT INTO inverted_index (rowid, title, snippet, url) VALUES (?, ?, ?, ?)",
                    (rowid, title, snippet, url)
                )
                added += 1
                total_docs += 1
                if "wikipedia.org" in url:
                    wiki_docs += 1

        conn.commit()
        print(f"[ZenithalTurboBot] Shard: {db_path} | Added: {added:,} | Total in Shard: {total_docs:,}")

    conn.close()

if __name__ == "__main__":
    run_turbobot()
