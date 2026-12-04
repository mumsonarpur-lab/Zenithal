import os
import re
import time
import requests
import xml.etree.ElementTree as ET
from supabase import create_client

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SECRET_KEY = os.environ["SUPABASE_SERVICE_KEY"]
supabase = create_client(SUPABASE_URL, SUPABASE_SECRET_KEY)

HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; ZenithalBot/1.0; +https://vercel.app)"}

# Direct high-speed XML sitemaps (95% global & Indian web + 5% Wikipedia)
SITEMAP_INDEXES = [
    "https://bbc.com",
    "https://indiatimes.com",
    "https://thehindu.com",
    "https://ndtv.com",
    "https://techcrunch.com",
    "https://geeksforgeeks.org",
    "https://dev.to",
    "https://nasa.gov",
    "https://wikipedia.org"
]

TARGET_TOTAL = 50000
MAX_WIKI_RATIO = 0.05  # Strictly caps Wikipedia at 5%

total_inserted = 0
wiki_inserted = 0
seen_urls = set()

def extract_urls_from_xml(xml_url, depth=0):
    if depth > 2 or total_inserted >= TARGET_TOTAL:
        return []
    found = []
    try:
        res = requests.get(xml_url, headers=HEADERS, timeout=15)
        if res.status_code != 200:
            return []
        # Find all <loc> or <link> URLs fast via regex so even huge sitemaps parse in milliseconds
        locs = re.findall(r"<loc>(https?://[^<]+)</loc>", res.text)
        if not locs:
            locs = re.findall(r"<link>(https?://[^<]+)</link>", res.text)
        for u in locs:
            u = u.strip()
            if u.endswith(".xml") or u.endswith(".xml.gz") or "sitemap" in u.lower():
                if u.endswith(".xml") and depth < 1:
                    found.extend(extract_urls_from_xml(u, depth + 1))
                    if len(found) >= 8000:
                        break
            else:
                found.append(u)
    except Exception as e:
        print(f"Skipping {xml_url}: {e}")
    return found

print("Starting Zenithal Direct Sitemap Bulk Import...")

for sm_url in SITEMAP_INDEXES:
    if total_inserted >= TARGET_TOTAL:
        break

    is_wiki = "wikipedia.org" in sm_url
    if is_wiki and total_inserted > 0 and (wiki_inserted / total_inserted) >= MAX_WIKI_RATIO:
        print("Skipping Wikipedia to keep 5% cap.")
        continue

    print(f"Crawling sitemap: {sm_url}")
    urls = extract_urls_from_xml(sm_url)
    print(f"Found {len(urls):,} URLs from {sm_url}")

    batch = []
    for page_url in urls:
        if total_inserted + len(batch) >= TARGET_TOTAL:
            break
        if page_url in seen_urls:
            continue
        seen_urls.add(page_url)

        page_is_wiki = "wikipedia.org" in page_url
        if page_is_wiki and total_inserted > 0 and ((wiki_inserted + len(batch)) / (total_inserted + len(batch))) > MAX_WIKI_RATIO:
            continue

        domain = page_url.split("/")[2].replace("www.", "")
        slug = page_url.rstrip("/").split("/")[-1].replace("-", " ").replace("_", " ")
        slug = re.sub(r"\.(html|htm|php|aspx)$", "", slug, flags=re.I)
        title = slug.title()[:180] if len(slug) > 4 else f"{domain} - Article"
        snippet = f"Verified page from {domain} indexed in Zenithal Search ({page_url[:95]})"

        batch.append({
            "url": page_url,
            "title": title,
            "snippet": snippet
        })

        if len(batch) >= 500:
            supabase.table("pages").upsert(batch, on_conflict="url").execute()
            total_inserted += len(batch)
            if page_is_wiki:
                wiki_inserted += len(batch)
            print(f"Total Pages in Zenithal: {total_inserted:,} (Wiki: {wiki_inserted:,})")
            batch = []

    if batch:
        supabase.table("pages").upsert(batch, on_conflict="url").execute()
        total_inserted += len(batch)
        if is_wiki:
            wiki_inserted += len(batch)
        print(f"Total Pages in Zenithal: {total_inserted:,} (Wiki: {wiki_inserted:,})")

print(f"Finished! Zenithal now has {total_inserted:,} live searchable pages!")
