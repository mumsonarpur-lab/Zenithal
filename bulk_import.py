import os
import json
import time
import requests
from supabase import create_client

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SECRET_KEY = os.environ["SUPABASE_SERVICE_KEY"]
supabase = create_client(SUPABASE_URL, SUPABASE_SECRET_KEY)

# Automatically fetch the newest live Common Crawl index URL
coll_info = requests.get("https://commoncrawl.org", timeout=15).json()
CC_INDEX = coll_info[0]["cdx-api"]
print(f"Connected to live Common Crawl Index: {CC_INDEX}")

DOMAINS = [
    "bbc.com", "://indiatimes.com", "thehindu.com", "ndtv.com",
    "indianexpress.com", "hindustantimes.com", "livemint.com", "moneycontrol.com",
    "techcrunch.com", "theverge.com", "wired.com", "arstechnica.com",
    "geeksforgeeks.org", "stackoverflow.com", "github.com", "dev.to",
    "medium.com", "sciencedaily.com", "nature.com", "nationalgeographic.com",
    "espn.com", "cricbuzz.com", "imdb.com", "britannica.com",
    "nasa.gov", "who.int", "un.org", "reuters.com",
    "en.wikipedia.org"
]

TARGET_TOTAL = 100000
MAX_WIKI_RATIO = 0.05  # Strictly caps Wikipedia at 5%

total_inserted = 0
wiki_inserted = 0

for domain in DOMAINS:
    if total_inserted >= TARGET_TOTAL:
        break

    is_wiki = "wikipedia.org" in domain
    if is_wiki and total_inserted > 0 and (wiki_inserted / total_inserted) >= MAX_WIKI_RATIO:
        print("Skipping Wikipedia to maintain 5% cap.")
        continue

    print(f"Fetching archived web pages for: {domain}...")
    try:
        query_url = f"{CC_INDEX}?url=*.{domain}/*&output=json&limit=4000&filter=status:200&filter=mime:text/html"
        res = requests.get(query_url, timeout=45, stream=True)

        batch = []
        seen_in_batch = set()
        for line in res.iter_lines():
            if not line:
                continue
            try:
                record = json.loads(line.decode("utf-8"))
            except Exception:
                continue

            page_url = record.get("url", "").split("#")[0].split("?")[0]
            if not page_url or page_url in seen_in_batch:
                continue
            seen_in_batch.add(page_url)

            if is_wiki and total_inserted > 0 and ((wiki_inserted + len(batch)) / (total_inserted + len(batch))) > MAX_WIKI_RATIO:
                break

            slug = page_url.rstrip("/").split("/")[-1].replace("-", " ").replace("_", " ")
            title = slug.title()[:180] if len(slug) > 4 else f"{domain} - Web Page"
            snippet = f"Indexed from {domain} via Zenithal Web Archive ({page_url[:90]})"

            batch.append({
                "url": page_url,
                "title": title,
                "snippet": snippet
            })

            if len(batch) >= 500:
                supabase.table("pages").upsert(batch, on_conflict="url").execute()
                total_inserted += len(batch)
                if is_wiki:
                    wiki_inserted += len(batch)
                print(f"Total Pages in Zenithal: {total_inserted:,} (Wiki: {wiki_inserted:,})")
                batch = []

        if batch:
            supabase.table("pages").upsert(batch, on_conflict="url").execute()
            total_inserted += len(batch)
            if is_wiki:
                wiki_inserted += len(batch)
            print(f"Total Pages in Zenithal: {total_inserted:,} (Wiki: {wiki_inserted:,})")

        time.sleep(1)

    except Exception as e:
        print(f"Error on {domain}: {e}")
        continue

print(f"Done! Zenithal now has {total_inserted:,} searchable pages.")
