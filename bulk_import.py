import os
import re
import time
import requests
from supabase import create_client

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SECRET_KEY = os.environ["SUPABASE_SERVICE_KEY"]
supabase = create_client(SUPABASE_URL, SUPABASE_SECRET_KEY)

HEADERS = {"User-Agent": "ZenithalBot/1.0 (+https://vercel.app)"}
MAX_WIKI_RATIO = 0.05  # Strictly caps Wikipedia at 5%

total_inserted = 0
wiki_inserted = 0
seen_urls = set()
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

def flush_batch():
    global total_inserted, wiki_inserted, batch
    if not batch:
        return
    try:
        supabase.table("pages").upsert(batch, on_conflict="url").execute()
        w_count = sum(1 for item in batch if "wikipedia.org" in item["url"])
        total_inserted += len(batch)
        wiki_inserted += w_count
        print(f"Total Pages in Zenithal: {total_inserted:,} (Wiki: {wiki_inserted:,})")
    except Exception as e:
        print(f"Supabase upsert error: {e}")
    batch = []

# 1. Dev.to API (Thousands of real tech & coding articles)
print("Fetching Dev.to articles...")
for page in range(1, 25):
    try:
        r = requests.get(f"https://dev.to{page}", headers=HEADERS, timeout=15).json()
        if not r:
            break
        for art in r:
            queue_page(art.get("url"), art.get("title"), art.get("description"))
    except Exception:
        pass

# 2. Reddit Public Feeds (Links to BBC, Reuters, Times of India, The Hindu, NASA, TechCrunch, etc.)
subreddits = ["worldnews", "india", "technology", "science", "programming", "news", "space", "gadgets", "business", "cricket"]
for sub in subreddits:
    print(f"Fetching web links from r/{sub}...")
    after = ""
    for _ in range(10):
        try:
            url = f"https://reddit.com{sub}/top.json?t=year&limit=100&after={after}"
            data = requests.get(url, headers=HEADERS, timeout=15).json()
            children = data.get("data", {}).get("children", [])
            if not children:
                break
            for c in children:
                post = c.get("data", {})
                ext_url = post.get("url", "")
                if ext_url and "reddit.com" not in ext_url and "redd.it" not in ext_url:
                    domain = post.get("domain", "web")
                    queue_page(ext_url, post.get("title"), f"Featured on {domain} — {post.get('title')}")
            after = data.get("data", {}).get("after")
            if not after:
                break
            time.sleep(0.5)
        except Exception:
            break

# 3. Direct Uncompressed RSS Feeds (India & Global News, Science, Tech)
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
wiki_target = int(total_inserted * MAX_WIKI_RATIO)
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
