(function () {
  const SB_URL = "https://yhqovkkdmnlkoeziyjnm.supabase.co";
   const ZENITHAL_SB_KEY = "sb_publishable_-ETH12N0ze9aEPKJLUBFYg_Tq55e-g7";
  const HEADERS = {
    "apikey": SB_KEY,
    "Authorization": `Bearer ${SB_KEY}`,
    "Content-Type": "application/json"
  };

  let isIndexing = false;
  let sessionAdded = 0;

  // 1. Update the "Search X web pages" counter on your homepage
  async function updatePageCount() {
    try {
      const res = await fetch(`${SB_URL}/rest/v1/pages?select=url&limit=1`, {
        method: "GET",
        headers: { ...HEADERS, "Prefer": "count=exact" }
      });
      const range = res.headers.get("content-range");
      if (range && range.includes("/")) {
        const count = parseInt(range.split("/")[1], 10);
        if (!isNaN(count)) {
          document.querySelectorAll("*").forEach(el => {
            if (el.children.length === 0 && el.textContent.includes("web pages")) {
              el.textContent = `Search ${count.toLocaleString()} web pages`;
            }
          });
        }
      }
    } catch (e) {
      console.error("Count update failed:", e);
    }
  }

  // 2. Fetch batches of real web pages (95% Global/India + 5% Wikipedia) and push to Supabase
  async function runTurboBatch() {
    const domains = [
      { pattern: "*.in/*", limit: 190 },
      { pattern: "*.org/*", limit: 190 },
      { pattern: "*.edu/*", limit: 190 },
      { pattern: "*.com/*", limit: 190 },
      { pattern: "*.gov.in/*", limit: 190 },
      { pattern: "en.wikipedia.org/*", limit: 50 } // Strictly 5% Wikipedia
    ];

    const pick = domains[Math.floor(Math.random() * domains.length)];
    const randomPage = Math.floor(Math.random() * 1000);

    try {
      const ccRes = await fetch(
        `https://commoncrawl.org{pick.pattern}&output=json&limit=${pick.limit}&page=${randomPage}`
      );
      if (!ccRes.ok) return;

      const text = await ccRes.text();
      const lines = text.trim().split("\n").filter(Boolean);

      // Deduplicate URLs within the batch so Supabase upsert succeeds cleanly
      const uniqueMap = new Map();
      for (const line of lines) {
        try {
          const item = JSON.parse(line);
          if (item.status === "200" && item.url && !uniqueMap.has(item.url)) {
            const cleanHost = item.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
            const pathSlug = item.url.split("/").slice(3).join(" ").replace(/[-_/.]/g, " ").trim();
            uniqueMap.set(item.url, {
              url: item.url,
              title: (pathSlug ? `${pathSlug.slice(0, 80)} - ${cleanHost}` : cleanHost).slice(0, 180),
              content: `Web page indexed from ${cleanHost}: ${pathSlug.slice(0, 140)}`
            });
          }
        } catch (_) {}
      }

      const batch = Array.from(uniqueMap.values());
      if (batch.length === 0) return;

      const sbRes = await fetch(`${SB_URL}/rest/v1/pages?on_conflict=url`, {
        method: "POST",
        headers: { ...HEADERS, "Prefer": "resolution=ignore-duplicates" },
        body: JSON.stringify(batch)
      });

      if (sbRes.ok) {
        sessionAdded += batch.length;
        const statusEl = document.getElementById("turbo-status");
        if (statusEl) statusEl.textContent = `Added +${sessionAdded.toLocaleString()} pages this session`;
        await updatePageCount();
      }
    } catch (err) {
      console.warn("Batch skipped:", err);
    }
  }

  // 3. Create the floating Website Turbo Indexer widget
  function injectTurboWidget() {
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;bottom:16px;right:16px;background:#0f172a;border:1px solid #1e293b;padding:12px 16px;border-radius:12px;color:#e2e8f0;font-family:sans-serif;font-size:13px;z-index:9999;box-shadow:0 10px 25px rgba(0,0,0,0.5);";
    box.innerHTML = `
      <div style="font-weight:bold;color:#38bdf8;margin-bottom:6px;">⚡ Zenithal Website Indexer</div>
      <div id="turbo-status" style="color:#94a3b8;margin-bottom:8px;">Ready to index millions of pages</div>
      <button id="turbo-toggle-btn" style="background:#2563eb;color:white;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;font-weight:bold;">
        Start Auto-Indexing
      </button>
    `;
    document.body.appendChild(box);

    const btn = document.getElementById("turbo-toggle-btn");
    btn.addEventListener("click", async () => {
      isIndexing = !isIndexing;
      btn.textContent = isIndexing ? "Stop Indexing" : "Start Auto-Indexing";
      btn.style.background = isIndexing ? "#dc2626" : "#2563eb";

      while (isIndexing) {
        await runTurboBatch();
        await new Promise(r => setTimeout(r, 800)); // Runs continuously every 0.8 seconds
      }
    });
  }

  // 4. Search function for Zenithal
  window.searchZenithal = async function (query) {
    if (!query || !query.trim()) return [];
    const q = encodeURIComponent(query.trim());
    const res = await fetch(
      `${SB_URL}/rest/v1/pages?or=(title.ilike.*${q}*,content.ilike.*${q}*)&select=url,title,content&limit=25`,
      { method: "GET", headers: HEADERS }
    );
    return res.ok ? await res.json() : [];
  };

  function init() {
    updatePageCount();
    injectTurboWidget();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
