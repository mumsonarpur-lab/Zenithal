(function () {
  const SB_URL = "https://supabase.co";
  const ZENITHAL_SB_KEY = "sb_publishable_-ETH12N0ze9aEPKJLUBFYg_Tq55e-g7";
  const SB_HEADERS = {
    "apikey": SB_KEY,
    "Authorization": `Bearer ${SB_KEY}`,
    "Content-Type": "application/json"
  };

  // 1. Update the "Search X web pages" counter
  async function loadLivePageCount() {
    try {
      const response = await fetch(`${SB_URL}/rest/v1/pages?select=url&limit=1`, {
        method: "GET",
        headers: {
          ...SB_HEADERS,
          "Prefer": "count=exact"
        }
      });

      const contentRange = response.headers.get("content-range");
      if (contentRange && contentRange.includes("/")) {
        const totalPages = parseInt(contentRange.split("/")[1], 10);
        if (!isNaN(totalPages)) {
          const elements = document.querySelectorAll("p, span, div, h2, h3");
          for (const el of elements) {
            if (el.children.length === 0 && el.textContent.includes("web pages")) {
              el.textContent = `Search ${totalPages.toLocaleString()} web pages`;
            }
          }
        }
      }
    } catch (error) {
      console.error("Zenithal count error:", error);
    }
  }

  // 2. Search Supabase + Live Web Fallback
  window.searchZenithal = async function (query) {
    if (!query || !query.trim()) return [];
    const cleanQuery = encodeURIComponent(query.trim());

    const response = await fetch(
      `${SB_URL}/rest/v1/pages?or=(title.ilike.*${cleanQuery}*,content.ilike.*${cleanQuery}*)&select=url,title,content&limit=20`,
      { method: "GET", headers: SB_HEADERS }
    );

    let results = response.ok ? await response.json() : [];

    // Live web fallback if your database has fewer than 5 matches
    if (results.length < 5) {
      try {
        const wikiRes = await fetch(
          `https://wikipedia.org{cleanQuery}&format=json&origin=*&srlimit=5`
        );
        const wikiData = await wikiRes.json();
        if (wikiData?.query?.search) {
          const liveResults = wikiData.query.search.map(item => ({
            url: `https://wikipedia.org{encodeURIComponent(item.title.replace(/ /g, "_"))}`,
            title: item.title,
            content: item.snippet.replace(/<\/?[^>]+(>|$)/g, "")
          }));
          results = [...results, ...liveResults];
        }
      } catch (e) {
        console.error("Live fallback error:", e);
      }
    }

    return results;
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadLivePageCount);
  } else {
    loadLivePageCount();
  }
})();
