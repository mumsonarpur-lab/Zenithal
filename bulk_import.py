import os
import re
import time
import requests

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SUPABASE_SECRET_KEY = os.environ["SUPABASE_SERVICE_KEY"]

SB_HEADERS = {
    "apikey": SUPABASE_SECRET_KEY,
    "Authorization": f"Bearer {SUPABASE_SECRET_KEY}",
    "Content-Type": "application/json",
    "Prefer": "resolution=ignore-duplicates"
}

HEADERS = {"User-Agent": "ZenithalBot/1.0 (+https://vercel.app)"}
MAX_WIKI_RATIO = 0.05  # Strictly caps Wikipedia at 5%

total_inserted = 0
wiki_inserted = 0
seen_urls = set()
batch = []

def flush_batch():
    global total_inserted, wiki_inserted, batch
    if not batch:
        return
    res = requests.post(f"{SUPABASE_URL}/rest/v1/pages", headers=SB_HEADERS, json=batch, timeout=20)
    if res.status_code in (200, 201):
        w_count = sum(1 for item in batch if "wikipedia.org" in item["url"])
        total_inserted += len(batch)
        wiki_inserted += w_count
        print(f"SUCCESS! Total Pages in Zenithal: {total_inserted:,} (Wiki: {wiki_inserted:,})")
    else:
        print(f"Supabase REST Error {res.status_code}: {res.text}")
    batch = []

def queue_page(url, title, snippet):
    global total_inserted, wiki_inserted, batch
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
    if len(batch) >= 250:
        flush_batch()

# 1. Dev.to API (Thousands of real tech & coding articles)
print("Fetching Dev.to articles...")
for page in range(1, 30):
    try:
        r = requests.get(f"https://dev.to{page}", headers=HEADERS, timeout=15).json()
        if not r or not isinstance(r, list):
            break
        for art in r:
            queue_page(art.get("url"), art.get("title"), art.get("description"))
    except Exception:
        pass

# 2. Hacker News Top & Best Stories (Real global tech, science, business & news websites)
print("Fetching Hacker News stories...")
try:
    ids = requests.get("https://firebaseio.com", timeout=15).json()[:300]
    for item_id in ids:
        item = requests.get(f"https://firebaseio.com{item_id}.json", timeout=10).json()
        if item and item.get("url"):
            queue_page(item["url"], item.get("title"), f"Trending on the web: {item.get('title')}")
except Exception:
    pass

# 3. Direct RSS Feeds (India & Global News, Science, Tech)
rss_feeds = [
    "https://indiatimes.com",
    "https://indiatimes.com",
    "https://thehindu.com",
    "https://bbci.co.uk",
    "https://bbci.co.uk",
    "https://techcrunch.com",
    "https://sciencedaily.com",
    "https://nasa.gov"
]
for feed in rss_feeds:
    print(f"Fetching RSS: {feed}...")
    try:
        xml_text = requests.get(feed, headers=HEADERS, timeout=15).text
        items = re.findall(r"<item>(.*?)</item>", xml_text, re.S)
        for item in items:
            t_m = re.search(r"<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</title>", item, re.S)
            l_m = re.search(r"<link>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</link>", item, re.S)
            d_m = re.search(r"<description>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</description>", item, re.S)
            if t_m and l_m:
                clean_desc = re.sub(r"<[^>]+>", "", d_m.group(1)).strip() if d_m else ""
                queue_page(l_m.group(1).strip(), t_m.group(1).strip(), clean_desc)
    except Exception:
        pass

# 4. Wikipedia API (Strictly capped at 5% of total pages!)
wiki_target = max(10, int(total_inserted * MAX_WIKI_RATIO))
print(f"Fetching up to {wiki_target} Wikipedia pages (5% cap)...")
while wiki_inserted < wiki_target:
    try:
        w_res = requests.get("https://wikipedia.org", headers=HEADERS, timeout=15).json()
        for page in w_res.get("query", {}).get("random", []):
            if wiki_inserted >= wiki_target:
                break
            w_title = page["title"]
            w_url = f"https://wikipedia.org{w_title.replace(' ', '_')}"
            queue_page(w_url, f"{w_title} - Wikipedia", f"Encyclopedia article on {w_title} from Wikipedia.")
    except Exception:
        break

flush_batch()
print(f"COMPLETE! Zenithal now has {total_inserted:,} real pages ({wiki_inserted:,} Wikipedia)!")
