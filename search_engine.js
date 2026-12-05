// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abhinit Pandey - Zenithal Instant Search & Live Counter

(function () {
  function getResultsBox() {
    return (
      document.getElementById("results") ||
      document.getElementById("search-results") ||
      document.getElementById("results-container") ||
      Array.from(document.querySelectorAll("div")).find(el =>
        el.textContent.trim().startsWith("Searching Zenithal") && el.children.length <= 2
      )
    );
  }

  function renderResults(results, query) {
    const box = getResultsBox();
    if (!box) return;

    if (!results || results.length === 0) {
      box.innerHTML = `<div style="color:#94a3b8;text-align:left;">No pages matched "<strong>${query}</strong>" yet—ZenithalBot is indexing more every 15 minutes!</div>`;
      return;
    }

    box.innerHTML = results.map(r => `
      <div style="margin-bottom:18px;text-align:left;border-bottom:1px solid #1e293b;padding-bottom:12px;">
        <div style="font-size:12px;color:#38bdf8;word-break:break-all;">${r.url}</div>
        <a href="${r.url}" target="_blank" style="font-size:18px;color:#60a5fa;text-decoration:none;font-weight:bold;display:block;margin:4px 0;">
          ${r.title}
        </a>
        <div style="font-size:14px;color:#cbd5e1;line-height:1.4;">${r.snippet}</div>
      </div>
    `).join("");
  }

  window.searchZenithal = async function (query) {
    const q = (query || "").trim();
    if (!q) return [];

    const box = getResultsBox();
    if (box) {
      box.innerHTML = `<div style="color:#38bdf8;text-align:left;">Searching Zenithal for "${q}"...</div>`;
    }

    try {
      const res = await fetch(`/api/search?action=search&q=${encodeURIComponent(q)}&t=${Date.now()}`, {
        cache: "no-store"
      });
      const data = await res.json();
      const results = data.results || [];
      renderResults(results, q);
      return results;
    } catch (err) {
      if (box) {
        box.innerHTML = `<div style="color:#f87171;text-align:left;">Search error: ${err.message}</div>`;
      }
      return [];
    }
  };

  // Override any older search functions inside index.html
  window.performSearch = function () {
    const input = document.querySelector("input[type='text'], input[type='search']");
    if (input) window.searchZenithal(input.value);
  };

  async function syncRealCount() {
    try {
      const res = await fetch(`/api/search?action=count&t=${Date.now()}`, {
        cache: "no-store"
      });
      const data = await res.json();

      if (typeof data.total_pages === "number" && data.total_pages > 0) {
        const formatted = `Search ${data.total_pages.toLocaleString()} web pages`;
        document.querySelectorAll("*").forEach(el => {
          if (el.children.length === 0 && el.textContent.includes("web pages")) {
            if (el.textContent !== formatted) el.textContent = formatted;
          }
        });
      }
    } catch (e) {}
  }

  function initZenithalEngine() {
    syncRealCount();
    setInterval(syncRealCount, 5000);

    // Clear the stuck "Searching Zenithal..." placeholder on load
    const box = getResultsBox();
    if (box && box.textContent.trim() === "Searching Zenithal...") {
      box.innerHTML = `<div style="color:#64748b;text-align:center;">Type anything above and press Enter or click Search Zenithal</div>`;
    }

    const input = document.querySelector("input[type='text'], input[type='search']");
    const searchBtn = Array.from(document.querySelectorAll("button")).find(b =>
      b.textContent.includes("Search Zenithal")
    );

    if (searchBtn) {
      searchBtn.removeAttribute("onclick");
      searchBtn.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (input) window.searchZenithal(input.value);
      }, true);
    }

    if (input) {
      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopImmediatePropagation();
          window.searchZenithal(input.value);
        }
      }, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initZenithalEngine);
  } else {
    initZenithalEngine();
  }
})();
