// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Abhinit Pandey - Zenithal Search & Counter

(function () {
  async function updateCount() {
    try {
      const res = await fetch("/api/search?action=count&t=" + Date.now(), { cache: "no-store" });
      const data = await res.json();
      if (data && typeof data.total_pages === "number" && data.total_pages > 0) {
        const label = "Search " + data.total_pages.toLocaleString() + " web pages";
        const all = document.getElementsByTagName("*");
        for (let i = 0; i < all.length; i++) {
          const el = all[i];
          if (el.children.length === 0 && el.textContent.indexOf("web pages") !== -1) {
            el.textContent = label;
          }
        }
      }
    } catch (err) {
      console.error("Count fetch failed:", err);
    }
  }

  function getOrCreateResultsBox() {
    let box =
      document.getElementById("zenithal-live-results") ||
      document.getElementById("results") ||
      document.getElementById("search-results");

    if (!box) {
      box = document.createElement("div");
      box.id = "zenithal-live-results";
      box.style.maxWidth = "720px";
      box.style.margin = "28px auto";
      box.style.padding = "0 16px";
      box.style.textAlign = "left";
      const footer = document.querySelector("footer");
      if (footer && footer.parentNode) {
        footer.parentNode.insertBefore(box, footer);
      } else {
        document.body.appendChild(box);
      }
    }
    return box;
  }

  window.searchZenithal = async function (rawQuery) {
    const q = (rawQuery || "").trim();
    if (!q) return;

    const box = getOrCreateResultsBox();
    box.style.display = "block";
    box.innerHTML = '<div style="color:#38bdf8;padding:12px 0;">Searching Zenithal for "' + q + '"...</div>';

    try {
      const res = await fetch("/api/search?action=search&q=" + encodeURIComponent(q) + "&t=" + Date.now(), {
        cache: "no-store"
      });
      const data = await res.json();
      const results = data.results || [];

      if (results.length === 0) {
        box.innerHTML =
          '<div style="color:#94a3b8;padding:12px 0;">No pages matched "<strong>' +
          q +
          '</strong>" yet—ZenithalBot is indexing more every 15 minutes!</div>';
        return;
      }

      box.innerHTML = results
        .map(function (r) {
          return (
            '<div style="margin-bottom:18px;border-bottom:1px solid #1e293b;padding-bottom:12px;">' +
            '<div style="font-size:12px;color:#38bdf8;word-break:break-all;">' + r.url + "</div>" +
            '<a href="' + r.url + '" target="_blank" style="font-size:18px;color:#60a5fa;text-decoration:none;font-weight:bold;display:block;margin:4px 0;">' +
            r.title +
            "</a>" +
            '<div style="font-size:14px;color:#cbd5e1;line-height:1.4;">' + r.snippet + "</div>" +
            "</div>"
          );
        })
        .join("");
    } catch (err) {
      box.innerHTML = '<div style="color:#f87171;padding:12px 0;">Search error: ' + err.message + "</div>";
    }
  };

  function setupZenithal() {
    updateCount();
    setInterval(updateCount, 5000);

    const input = document.querySelector("input[type='text'], input[type='search']");
    const form = input ? input.closest("form") : null;

    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (input && input.value.trim()) {
          window.searchZenithal(input.value);
        }
      });
    }

    const buttons = document.querySelectorAll("button");
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      if (btn.textContent.indexOf("Search Zenithal") !== -1) {
        btn.type = "button";
        btn.onclick = function (e) {
          e.preventDefault();
          if (input && input.value.trim()) {
            window.searchZenithal(input.value);
          }
        };
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupZenithal);
  } else {
    setupZenithal();
  }
})();
