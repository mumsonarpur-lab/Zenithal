const ZENITHAL_SB_URL = "https://supabase.co";
const ZENITHAL_SB_KEY = "sb_publishable_-ETH12N0ze9aEPKJLUBFYg_Tq55e-g7";

async function zenithalSupabaseSearch(rawQuery) {
  try {
    const endpoint = `${ZENITHAL_SB_URL}/rest/v1/pages?or=(title.ilike.*${encodeURIComponent(rawQuery)}*,snippet.ilike.*${encodeURIComponent(rawQuery)}*)&order=inbound_links.desc&limit=25`;
    const response = await fetch(endpoint, {
      headers: {
        "apikey": ZENITHAL_SB_KEY
      }
    });
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (err) {
    return [];
  }
}

async function refreshZenithalCounter() {
  try {
    const res = await fetch(`${ZENITHAL_SB_URL}/rest/v1/pages?select=id&limit=1`, {
      headers: {
        "apikey": ZENITHAL_SB_KEY,
        "Prefer": "count=exact"
      }
    });
    const countHeader = res.headers.get("content-range");
    const el = document.getElementById("pageCounter");
    if (countHeader && countHeader.includes("/") && el) {
      const total = Number(countHeader.split("/")[1]);
      if (!isNaN(total)) {
        el.textContent = `Search ${total.toLocaleString()} web pages`;
      }
    }
  } catch (err) {}
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", refreshZenithalCounter);
} else {
  refreshZenithalCounter();
}
