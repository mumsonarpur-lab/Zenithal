// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abhinit Pandey - Zenithal Frontend Engine

(function () {
  async function loadZenithalCount() {
    try {
      const res = await fetch("/api/search?action=count");
      const data = await res.json();
      if (typeof data.total_pages === "number") {
        document.querySelectorAll("*").forEach(el => {
          if (el.children.length === 0 && el.textContent.includes("web pages")) {
            el.textContent = `Search ${data.total_pages.toLocaleString()} web pages`;
          }
        });
      }
    } catch (e) {
      console.error("Failed to load Zenithal count:", e);
    }
  }

  window.searchZenithal = async function (query) {
    if (!query || !query.trim()) return [];
    const res = await fetch(`/api/search?action=search&q=${encodeURIComponent(query.trim())}`);
    const data = await res.json();
    return data.results || [];
  };

  function renderResults(results, query) {
    const box = document.getElementById("results") ||
                document.getElementById("search-results") ||
                Array.from(document.querySelectorAll("div")).find(el => el.textContent.trim() === "Searching Zenithal...");
    if (!box) return;

    if (!results || results.length === 0) {
      box.innerHTML = `<div style="color:#94a3b8;text-align:left;">No pages matched "<strong>${query}</strong>" yet—ZenithalBot is indexing more every 15 minutes!</div>`;
      return;
    }

    box.innerHTML = results.map(r => `
      <div style="margin-bottom:18px;text-align:left;border-bottom:1px solid #1e293b;padding-bottom:12px;">
        <div style="font-size:12px;color:#38bdf8;">${r.url}</div>
        <a href="${r.url}" target="_blank" style="font-size:18px;color:#60a5fa;text-decoration:none;font-weight:bold;display:block;margin:3px 0;">
          ${r.title}
        </a>
        <div style="font-size:14px;color:#cbd5e1;">${r.snippet}</div>
      </div>
    `).join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadZenithalCount();

    const input = document.querySelector("input[type='text'], input[type='search']");
    const btn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("Search Zenithal"));

    async function handleSearch(e) {
      if (e) e.preventDefault();
      if (!input || !input.value.trim()) return;
      const q = input.value.trim();
      const results = await window.searchZenithal(q);
      renderResults(results, q);
    }

    if (btn) btn.addEventListener("click", handleSearch);
    if (input) {
      input.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleSearch(e);
      });
    }
  });
})();
