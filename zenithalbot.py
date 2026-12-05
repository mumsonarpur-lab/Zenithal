# Setup for zenithalbot.py including imports, configuration constants, hash functions, and database shard initialization.
import os, re, glob, time, random, hashlib, sqlite3, asyncio, aiohttp
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from collections import deque

os.makedirs("data", exist_ok=True)
MAX_SHARD_BYTES = 75 * 1024 * 1024
FRONTIER_FILE = "data/frontier.txt"

# RSS and seed URL configurations omitted for brevity
async def fetch_rss(session):
    found = []
    for feed in RSS_FEEDS:
        try:
            async with session.get(feed, timeout=8) as r:
                xml = await r.text(errors="ignore")
                root = ET.fromstring(xml)
                for e in root.iter():
                    if (e.tag.endswith("link") or e.tag.endswith("loc")) and e.text:
                        u = e.text.strip()
                        if u.startswith("http"):
                            found.append(u)
        except Exception:
            pass
    return found

async def crawl_page(session, url):
    headers = {"User-Agent": "ZenithalBot/2.2 (+https://vercel.app)"}
    try:
        async with session.get(url, headers=headers, timeout=6) as res:
            if res.status != 200 or "text/html" not in res.headers.get("Content-Type", ""):
                return None
            soup = BeautifulSoup(await res.text(errors="ignore"), "html.parser")
            img_url = ""
            og = soup.find("meta", property="og:image")
            if og and og.get("content"):
                img_url = urljoin(url, og["content"])
            for tag in soup(["script", "style", "noscript", "nav", "footer"]):
                tag.decompose()
            title = soup.title.string.strip() if soup.title and soup.title.string else url
            snippet = " ".join(soup.get_text().split())[:220]
            links = []
            for a in soup.find_all("a", href=True):
                full = urljoin(url, a["href"]).split("#")[0].split("?")[0]
                if urlparse(full).scheme in ("http", "https") and 10 < len(full) < 200:
                    links.append(full)
            return (url, title[:160], snippet, img_url, list(set(links))[:40])
    except Exception:
        return None
async def run_zenithalbot(pages_per_run=5000):
    db_path = get_active_shard()
    conn = init_shard(db_path)
    c = conn.cursor()
    total_docs = c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]
    saved = open(FRONTIER_FILE, encoding="utf-8", errors="ignore").read().splitlines() if os.path.exists(FRONTIER_FILE) else []
    seen = load_known_hashes()
    timers, added = {}, 0
    async with aiohttp.ClientSession(connector=aiohttp.TCPConnector(limit=65)) as s:
        rss_links = await fetch_rss(s)
        queue = deque(PRIORITY_SEEDS + rss_links + saved)
        for u in queue:
            seen.add(get_url_hash(u))
        while queue and added < pages_per_run:
            if os.path.exists(db_path) and os.path.getsize(db_path) >= MAX_SHARD_BYTES:
                conn.commit(); conn.close()
                db_path = get_active_shard(); conn = init_shard(db_path); c = conn.cursor()
            batch, deferred, now = [], [], time.time()
            while queue and len(batch) < 50:
                u = queue.popleft()
                dom = urlparse(u).netloc
                if now - timers.get(dom, 0) >= 0.8:
                    timers[dom] = now; batch.append(u)
                else:
                    deferred.append(u)
            queue.extend(deferred)
            if not batch:
                await asyncio.sleep(0.2); continue
            for item in await asyncio.gather(*(crawl_page(s, u) for u in batch)):
                if not item: continue
                url, title, snippet, img_url, links = item
                h = get_url_hash(url)
                c.execute("INSERT OR IGNORE INTO pages (url_hash, url, title, snippet, image_url) VALUES (?, ?, ?, ?, ?)", (h, url, title, snippet, img_url))
                if c.rowcount > 0:
                    rid = c.lastrowid
                    c.execute("INSERT INTO inverted_index (rowid, title, snippet, url) VALUES (?, ?, ?, ?)", (rid, title, snippet, url))
                    added += 1
                    c.executemany("INSERT INTO links (from_id, to_url) VALUES (?, ?)", [(rid, l) for l in links])
                    for l in links:
                        lh = get_url_hash(l)
                        if lh not in seen and len(seen) < 2_000_000:
                            seen.add(lh); queue.append(l)
            conn.commit()
    open(FRONTIER_FILE, "w", encoding="utf-8").write("\n".join(list(queue)[:50000]))
    c.execute("UPDATE pages SET pagerank = 1.0 + (SELECT COUNT(*) * 0.15 FROM links WHERE links.to_url = pages.url)")
    conn.commit(); conn.close()

if __name__ == "__main__":
    asyncio.run(run_zenithalbot(5000))
