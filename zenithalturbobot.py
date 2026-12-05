# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Abhinit Pandey - ZenithalTurboBot Async Spider

import os
import re
import glob
import time
import random
import hashlib
import sqlite3
import asyncio
import aiohttp
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from collections import deque

os.makedirs("data", exist_ok=True)
MAX_SHARD_BYTES = 75 * 1024 * 1024
TURBO_FRONTIER = "data/turbo_frontier.txt"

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
    c.execute("""
        CREATE TABLE IF NOT EXISTS links (
            from_id INTEGER,
            to_url TEXT
        )
    """)
    conn.commit()
    return conn

def load_all_known_hashes():
    known = set()
    for shard in glob.glob("data/zenithal_shard_*.db"):
        try:
            conn = sqlite3.connect(shard)
            for (h,) in conn.execute("SELECT url_hash FROM pages"):
                known.add(h)
            conn.close()
        except Exception:
            pass
    return known

async def fetch_page(session, url):
    headers = {"User-Agent": "ZenithalTurboBot/2.0 (+https://vercel.app)"}
    try:
        async with session.get(url, headers=headers, timeout=6) as res:
            if res.status != 200 or "text/html" not in res.headers.get("Content-Type", ""):
                return None
            html = await res.text(errors="ignore")
            soup = BeautifulSoup(html, "html.parser")
            for tag in soup(["script", "style", "noscript", "nav", "footer"]):
                tag.decompose()

            title = soup.title.string.strip() if soup.title and soup.title.string else url
            snippet = " ".join(soup.get_text().split())[:220]

            out_links = []
            for a in soup.find_all("a", href=True):
                full = urljoin(url, a["href"]).split("#")[0].split("?")[0]
                parsed = urlparse(full)
                if parsed.scheme in ("http", "https") and 10 < len(full) < 200:
                    out_links.append(full)

            return (url, title[:160], snippet, list(set(out_links))[:40])
    except Exception:
        return None

async def run_turbobot(pages_per_run=5000):
    db_path = get_turbo_shard()
    conn = init_shard(db_path)
    c = conn.cursor()

    total_docs = c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
    wiki_docs = c.execute("SELECT COUNT(*) FROM pages WHERE url LIKE '%wikipedia.org%'").fetchone()[0]

    turbo_seeds = [
        "https://hindustantimes.com",
        "https://livemint.com",
        "https://business-standard.com",
        "https://moneycontrol.com",
        "https://cricbuzz.com",
        "https://ndtv.com",
        "https://theverge.com",
        "https://arstechnica.com",
        "https://wired.com",
        "https://nasa.gov",
        "https://nature.com",
        "https://sciencedaily.com",
        "https://stackoverflow.com",
        "https://github.com",
        "https://wikipedia.org"
    ]
    random.shuffle(turbo_seeds)

    saved_urls = []
    if os.path.exists(TURBO_FRONTIER):
        with open(TURBO_FRONTIER, "r", encoding="utf-8", errors="ignore") as f:
            saved_urls = [line.strip() for line in f if line.strip()]

    queue = deque(saved_urls + turbo_seeds)
    seen_hashes = load_all_known_hashes()
    for u in queue:
        seen_hashes.add(get_url_hash(u))

    domain_timers = {}
    added_this_run = 0

    connector = aiohttp.TCPConnector(limit=65, ttl_dns_cache=300)
    async with aiohttp.ClientSession(connector=connector) as session:
        while queue and added_this_run < pages_per_run:
            if os.path.exists(db_path) and os.path.getsize(db_path) >= MAX_SHARD_BYTES:
                conn.commit()
                conn.close()
                db_path = get_turbo_shard()
                conn = init_shard(db_path)
                c = conn.cursor()

            batch, deferred = [], []
            now = time.time()
            while queue and len(batch) < 50:
                u = queue.popleft()
                if "wikipedia.org" in u and total_docs > 0 and (wiki_docs / total_docs) >= 0.05:
                    continue
                dom = urlparse(u).netloc
                if now - domain_timers.get(dom, 0) >= 0.8:
                    domain_timers[dom] = now
                    batch.append(u)
                else:
                    deferred.append(u)

            queue.extend(deferred)
            if not batch:
                await asyncio.sleep(0.2)
                continue

            results = await asyncio.gather(*(fetch_page(session, u) for u in batch))
            for item in results:
                if not item:
                    continue
                url, title, snippet, links = item
                h = get_url_hash(url)
                try:
                    c.execute(
                        "INSERT OR IGNORE INTO pages (url_hash, url, title, snippet) VALUES (?, ?, ?, ?)",
                        (h, url, title, snippet)
                    )
                    if c.rowcount > 0:
                        rowid = c.lastrowid
                        c.execute(
                            "INSERT INTO inverted_index (rowid, title, snippet, url) VALUES (?, ?, ?, ?)",
                            (rowid, title, snippet, url)
                        )
                        total_docs += 1
                        added_this_run += 1
                        if "wikipedia.org" in url:
                            wiki_docs += 1
                        c.executemany("INSERT INTO links (from_id, to_url) VALUES (?, ?)", [(rowid, l) for l in links])

                    for l in links:
                        lh = get_url_hash(l)
                        if lh not in seen_hashes and len(seen_hashes) < 2_000_000:
                            seen_hashes.add(lh)
                            queue.append(l)
                except Exception:
                    pass

            conn.commit()
            print(f"[ZenithalTurboBot] Shard: {db_path} | Added: {added_this_run:,} | Total in Shard: {total_docs:,}")

    with open(TURBO_FRONTIER, "w", encoding="utf-8") as f:
        for u in list(queue)[:50000]:
            f.write(u + "\n")

    c.execute("""
        UPDATE pages SET pagerank = 1.0 + (
            SELECT COUNT(*) * 0.15 FROM links WHERE links.to_url = pages.url
        )
    """)
    conn.commit()
    conn.close()

if __name__ == "__main__":
    asyncio.run(run_turbobot(pages_per_run=5000))
