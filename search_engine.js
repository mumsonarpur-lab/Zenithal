const ZENITHAL_SB_URL = "https://supabase.co";
const ZENITHAL_SB_KEY = "PASTE_YOUR_SB_PUBLISHABLE_KEY_HERE";

async function zenithalSupabaseSearch(rawQuery) {
  try {
    const endpoint = `${ZENITHAL_SB_URL}/rest/v1/pages?or=(title.ilike.*${encodeURIComponent(rawQuery)}*,snippet.ilike.*${encodeURIComponent(rawQuery)}*)&order=inbound_links.desc&limit=25`;
    const response = await fetch(endpoint, {
      headers: {
        "apikey": ZENITHAL_SB_KEY,
        "Authorization": `Bearer ${ZENITHAL_SB_KEY}`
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
    const res = await fetch(`${ZENITHAL_SB_URL}/rest/v1/pages?select=id`, {
      method: "HEAD",
      headers: {
        "apikey": ZENITHAL_SB_KEY,
        "Prefer": "count=exact"
      }
    });
    const countHeader = res.headers.get("content-range");
    if (countHeader && countHeader.includes("/")) {
      const total = Number(countHeader.split("/")[1]);
      const el = document.getElementById("pageCounter");
      if (el) el.textContent = `Search ${total.toLocaleString()} web pages`;
    }
  } catch (err) {}
}

window.addEventListener("DOMContentLoaded", refreshZenithalCounter);
refreshZenithalCounter();
