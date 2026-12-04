import os
import re
import requests

SUPABASE_URL = os.environ["SUPABASE_URL"].strip().rstrip("/")
SUPABASE_SECRET_KEY = os.environ["SUPABASE_SERVICE_KEY"].strip()

SB_HEADERS = {
    "apikey": SUPABASE_SECRET_KEY,
    "Content-Type": "application/json",
    "Prefer": "resolution=ignore-duplicates"
}

WEB_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
}

MAX_WIKI_RATIO = 0.05
total_inserted = 0
wiki_inserted = 0
seen_urls = set()
batch = []

def flush_batch():
    global total_inserted, wiki_inserted, batch
    if not batch:
        return
    try:
                res = requests.post(f"{SUPABASE_URL}/rest/v1/pages?on_conflict=url", headers=SB_HEADERS, json=batch, timeout=25)
 res = requests.post(f"{SUPABASE_URL}/rest/v1/pages", headers=SB_HEADERS, json=batch, timeout=25)
        if res.status_code in (200, 201):
            w_count = sum(1 for item in batch if "wikipedia.org" in item["url"])
            total_inserted += len(batch)
            wiki_inserted += w_count
            print(f"SUCCESS! Inserted {len(batch)} -> Total Pages: {total_inserted:,} (Wiki: {wiki_inserted:,})")
        else:
            print(f"SUPABASE ERROR {res.status_code}: {res.text}")
    except Exception as e:
        print(f"REQUEST EXCEPTION: {e}")
    batch = []

def queue_page(url, title, snippet):
    global batch
    if not url or not url.startswith("http") or url in seen_urls:
        return
    is_wiki = "wikipedia.org" in url
    if is_wiki and total_inserted > 0 and ((wiki_inserted + len(batch)) / (total_inserted + len(batch))) > MAX_WIKI_RATIO:
        return
    seen_urls.add(url)
    batch.append({
        "url": url[:500],
        "title": (title or url)[:200],
        "snippet": (snippet or title or "")[:300]
    })
    if len(batch) >= 100:
        flush_batch()

# 1. Dev.to API (Global tech & coding articles)
print("1. Fetching Dev.to...")
for page in range(1, 21):
    try:
        r = requests.get(f"https://dev.to{page}", headers=WEB_HEADERS, timeout=15)
        items = r.json()
        if not isinstance(items, list) or not items:
            break
        for art in items:
            queue_page(art.get("url"), art.get("title"), art.get("description"))
    except Exception as e:
        print(f"Dev.to err: {e}")
        break

# 2. Hacker News Top Stories (Worldwide tech, science, business & news links)
print("2. Fetching Hacker News...")
try:
    ids = requests.get("https://firebaseio.com", timeout=15).json()[:200]
    for item_id in ids:
        item = requests.get(f"https://firebaseio.com{item_id}.json", timeout=10).json()
        if item and item.get("url"):
            queue_page(item["url"], item.get("title"), f"Worldwide web story: {item.get('title')}")
except Exception as e:
    print(f"HN err: {e}")

# 3. Direct Global & Indian RSS Feeds
rss_feeds = [
    "https://indiatimes.com",
    "https://thehindu.com",
    "https://bbci.co.uk",
    "https://bbci.co.uk",
    "https://techcrunch.com",
    "https://sciencedaily.com",
    "https://nasa.gov"
]
print("3. Fetching RSS feeds...")
for feed in rss_feeds:
    try:
        xml_text = requests.get(feed, headers=WEB_HEADERS, timeout=15).text
        items = re.findall(r"<item>(.*?)</item>", xml_text, re.S)
        for item in items:
            t_m = re.search(r"<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</title>", item, re.S)
            l_m = re.search(r"<link>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</link>", item, re.S)
            d_m = re.search(r"<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</description>", item, re.S)
            if t_m and l_m:
                clean_desc = re.sub(r"<[^>]+>", "", d_m.group(1)).strip() if d_m else ""
                queue_page(l_m.group(1).strip(), t_m.group(1).strip(), clean_desc)
    except Exception as e:
        print(f"RSS err: {e}")

flush_batch()

# 4. Wikipedia API (Strictly capped at 5% of total pages!)
wiki_target = max(10, int(total_inserted * MAX_WIKI_RATIO))
print(f"4. Fetching up to {wiki_target} Wikipedia pages (5% cap)...")
while wiki_inserted < wiki_target:
    try:
        w_res = requests.get("https://wikipedia.org", headers=WEB_HEADERS, timeout=15).json()
        for page in w_res.get("query", {}).get("random", []):
            if wiki_inserted >= wiki_target:
                break
            w_title = page["title"]
            w_url = f"https://wikipedia.org{w_title.replace(' ', '_')}"
            queue_page(w_url, f"{w_title} - Wikipedia", f"Encyclopedia article on {w_title} from Wikipedia.")
    except Exception as e:
        print(f"Wiki err: {e}")
        break

flush_batch()
print(f"FINAL RESULT: Zenithal now has {total_inserted:,} real pages ({wiki_inserted:,} Wikipedia)!")
