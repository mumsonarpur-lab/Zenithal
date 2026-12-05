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

  function findResultsContainer() {
    return (
      document.getElementById("results") ||
      document.getElementById("search-results") ||
      document.getElementById("results-container") ||
      Array.from(document.querySelectorAll("div")).find(
        el => el.textContent.includes("Searching Zenithal") && el.children.length <= 2
      )
    );
  }

  function renderResults(results, query) {
    const box = findResultsContainer();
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

  window.searchZenithal = async function (query) {
    const q = (query || "").trim();
    if (!q) return [];
    const box = findResultsContainer();
    if (box) box.innerHTML = `<div style="color:#38bdf8;text-align:left;">Searching ${q}...</div>`;

    try {
      const res = await fetch(`/api/search?action=search&q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const results = data.results || [];
      renderResults(results, q);
      return results;
    } catch (err) {
      if (box) box.innerHTML = `<div style="color:#f87171;text-align:left;">Search error: ${err.message}</div>`;
      return [];
    }
  };

  // Override any old inline search handlers in index.html
  window.performSearch = function () {
    const input = document.querySelector("input[type='text'], input[type='search']");
    if (input) window.searchZenithal(input.value);
  };

  function bindSearchUI() {
    loadZenithalCount();

    const input = document.querySelector("input[type='text'], input[type='search']");
    const btn = Array.from(document.querySelectorAll("button")).find(b =>
      b.textContent.includes("Search Zenithal")
    );

    if (btn) {
      btn.removeAttribute("onclick");
      btn.onclick = function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (input) window.searchZenithal(input.value);
      };
    }

    if (input) {
      input.onkeydown = function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopImmediatePropagation();
          window.searchZenithal(input.value);
        }
      };
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindSearchUI);
  } else {
    bindSearchUI();
  }
})();
