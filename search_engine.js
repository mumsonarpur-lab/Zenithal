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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", loadZenithalCount);
  } else {
    loadZenithalCount();
  }
})();
