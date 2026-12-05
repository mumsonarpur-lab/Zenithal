import os
import re
import xml.etree.ElementTree as ET
from urllib.parse import urljoin, urlparse
import requests
from bs4 import BeautifulSoup

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()

HEADERS = {
    "User-Agent": "ZenithalBot/2.0 (+https://vercel.app)"
}

# 100% Independent Seed Sources (Direct News, Weather, Science & Knowledge Sites)
SEED_URLS = [
    "https://bbci.co.uk",
    "https://indiatimes.com",
    "https://thehindu.com",
    "https://techcrunch.com",
    "https://sciencedaily.com",
    "https://imd.gov.in",
    "https://wikipedia.org",
    "https://wikipedia.org",
    "https://wikipedia.org",
    "https://wikipedia.org"
]


def discover_links():
    urls = set()
    for seed in SEED_URLS:
        try:
            res = requests.get(seed, headers=HEADERS, timeout=10)
            if res.status_code != 200:
                continue
            if "<rss" in res.text or "<urlset" in res.text or "<feed" in res.text:
                root = ET.fromstring(res.content)
                for elem in root.iter():
                    if (elem.tag.endswith("link") or elem.tag.endswith("loc")) and elem.text:
                        link = elem.text.strip()
                        if link.startswith("http"):
                            urls.add(link)
            else:
                soup = BeautifulSoup(res.text, "html.parser")
                for a in soup.find_all("a", href=True):
                    full_url = urljoin(seed, a["href"]).split("#")[0]
                    if full_url.startswith("http") and len(full_url) < 200:
                        urls.add(full_url)
        except Exception as e:
            print(f"Skipped {seed}: {e}")
    return list(urls)


def crawl_page(url):
    try:
        res = requests.get(url, headers=HEADERS, timeout=8)
        if res.status_code != 200 or "text/html" not in res.headers.get("Content-Type", ""):
            return None, []

        soup = BeautifulSoup(res.text, "html.parser")

        title = soup.title.string.strip() if soup.title and soup.title.string else urlparse(url).netloc
        title = re.sub(r"\s+", " ", title)[:180]

        paragraphs = [p.get_text(" ", strip=True) for p in soup.find_all("p")]
        text_blob = " ".join([p for p in paragraphs if len(p) > 40])
        snippet = re.sub(r"\s+", " ", text_blob)[:320]
        if not snippet:
            meta = soup.find("meta", attrs={"name": "description"})
            snippet = meta["content"].strip()[:320] if meta and meta.get("content") else title

        # Collect outbound links so ZenithalBot spiders deeper on its own
        child_links = []
        for a in soup.find_all("a", href=True)[:15]:
            next_url = urljoin(url, a["href"]).split("#")[0]
            if next_url.startswith("http") and len(next_url) < 200:
                child_links.append(next_url)

        return {
            "url": url,
            "title": title,
            "snippet": snippet,
            "inbound_links": 1
        }, child_links
    except Exception:
        return None, []


def save_to_supabase(records):
    if not records or not SUPABASE_URL or not SUPABASE_KEY:
        return
    endpoint = f"{SUPABASE_URL}/rest/v1/pages?on_conflict=url"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates"
    }
    for i in range(0, len(records), 50):
        batch = records[i:i + 50]
        res = requests.post(endpoint, json=batch, headers=headers, timeout=15)
        print(f"Saved batch {i // 50 + 1} -> Status {res.status_code}")


def main():
    print("🚀 ZenithalBot Independent Spider Starting...")
    queue = discover_links()
    visited = set()
    crawled_pages = []

    while queue and len(crawled_pages) < 150:
        url = queue.pop(0)
        if url in visited:
            continue
        visited.add(url)

        page, child_links = crawl_page(url)
        if page and len(page["snippet"]) > 30:
            crawled_pages.append(page)
            # Add newly discovered links to the queue (true independent web spidering!)
            for link in child_links:
                if link not in visited and len(queue) < 500:
                    queue.append(link)

    print(f"✅ ZenithalBot indexed {len(crawled_pages)} independent web pages")
    save_to_supabase(crawled_pages)


if __name__ == "__main__":
    main()
