import os
import re
import time
import requests
from bs4 import BeautifulSoup
from urllib.parse import urljoin, urlparse
from collections import deque
from concurrent.futures import ThreadPoolExecutor

MEILI_URL = os.environ["MEILI_URL"]           # e.g., https://meilisearch.io
MEILI_ADMIN_KEY = os.environ["MEILI_ADMIN_KEY"]

HEADERS = {"User-Agent": "ZenithalBot/1.0 (+https://vercel.app)"}
MEILI_HEADERS = {
    "Authorization": f"Bearer {MEILI_ADMIN_KEY}",
    "Content-Type": "application/json"
}

# Starting seed URLs (Global + Indian web + 5% Wikipedia)
SEED_URLS = [
    "https://ndtv.com",
    "https://indiatimes.com",
    "https://thehindu.com",
    "https://bbc.com",
    "https://reuters.com",
    "https://techcrunch.com",
    "https://ycombinator.com",
    "https://isro.gov.in",
    "https://india.gov.in",
    "https://wikipedia.org"
]

queue = deque(SEED_URLS)
visited = set(SEED_URLS)
crawled_docs = []

def is_allowed_wiki(url, total_count, wiki_count):
    if "wikipedia.org" not in url:
        return True
    return total_count == 0 or (wiki_count / total_count) < 0.05

def crawl_url(url):
    try:
        res = requests.get(url, headers=HEADERS, timeout=6)
        if res.status_code != 200 or "text/html" not in res.headers.get("Content-Type", ""):
            return None, []

        soup = BeautifulSoup(res.text, "html.parser")
        title = soup.title.string.strip() if soup.title and soup.title.string else url
        text = " ".join(soup.get_text().split())[:300]

        # Discover new outbound & internal links just like Googlebot
        new_links = []
        for a in soup.find_all("a", href=True):
            full_url = urljoin(url, a["href"]).split("#")[0]
            parsed = urlparse(full_url)
            if parsed.scheme in ("http", "https") and len(full_url) < 200:
                new_links.append(full_url)

        doc_id = re.sub(r"[^a-zA-Z0-9_-]", "_", url)[:200]
        doc = {
            "id": doc_id,
            "url": url,
            "title": title[:180],
            "content": text
        }
        return doc, new_links
    except Exception:
        return None, []

def run_zenithalbot(max_pages=2000):
    wiki_count = 0
    while queue and len(crawled_docs) < max_pages:
        batch_urls = []
        while queue and len(batch_urls) < 25:
            u = queue.popleft()
            if is_allowed_wiki(u, len(crawled_docs), wiki_count):
                batch_urls.append(u)

        with ThreadPoolExecutor(max_workers=20) as pool:
            results = list(pool.map(crawl_url, batch_urls))

        for doc, links in results:
            if doc:
                crawled_docs.append(doc)
                if "wikipedia.org" in doc["url"]:
                    wiki_count += 1
            for link in links:
                if link not in visited and len(visited) < 50000:
                    visited.add(link)
                    queue.append(link)

        # Push every 200 crawled pages to Meilisearch immediately
        if len(crawled_docs) >= 200:
            to_push = crawled_docs[:200]
            del crawled_docs[:200]
            r = requests.post(f"{MEILI_URL}/indexes/pages/documents", headers=MEILI_HEADERS, json=to_push)
            print(f"ZenithalBot indexed 200 pages | Status: {r.status_code} | Queue: {len(queue)}")

if __name__ == "__main__":
    run_zenithalbot(max_pages=2000)
