// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abhinit Pandey - Zenithal Live Counter & Search

(function () {
  async function syncRealCount() {
    try {
      const res = await fetch(`/api/search?action=count&t=${Date.now()}`, {
        cache: "no-store"
      });
      const data = await res.json();

      if (typeof data.total_pages === "number" && data.total_pages > 0) {
        const formatted = `Search ${data.total_pages.toLocaleString()} web pages`;
        document.querySelectorAll("*").forEach(el => {
          if (
            el.children.length === 0 &&
            (el.textContent.includes("web pages") || el.textContent.includes("5,030"))
          ) {
            if (el.textContent !== formatted) {
              el.textContent = formatted;
            }
          }
        });
      }
    } catch (e) {
      console.error("Count sync error:", e);
    }
  }

  // Run immediately and keep checking every 5 seconds
  syncRealCount();
  setInterval(syncRealCount, 5000);
})();
