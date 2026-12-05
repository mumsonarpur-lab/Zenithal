const SUPABASE_URL = "https://yhqovkkdmnlkoeziyjnm.supabase.co";
const ZENITHAL_SB_KEY = "sb_publishable_-ETH12N0ze9aEPKJLUBFYg_Tq55e-g7";

const HEADERS = {
  "apikey": SUPABASE_KEY,
  "Authorization": `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json"
};

// 1. Update the "Search X web pages" counter automatically on page load
async function loadLivePageCount() {
  try {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/pages?select=id&limit=1`, {
      method: "GET",
      headers: {
        ...HEADERS,
        "Prefer": "count=exact"
      }
    });

    const contentRange = response.headers.get("content-range");
    if (contentRange && contentRange.includes("/")) {
      const totalPages = parseInt(contentRange.split("/")[1], 10);
      if (!isNaN(totalPages)) {
        // Finds any element containing "web pages" or with id="page-count" and updates it
        const countEl = document.getElementById("page-count") || 
                        Array.from(document.querySelectorAll("p, span, div")).find(el => el.textContent.includes("Search 0 web pages"));
        if (countEl) {
          countEl.textContent = `Search ${totalPages.toLocaleString()} web pages`;
        }
      }
    }
  } catch (error) {
    console.error("Failed to fetch Zenithal page count:", error);
  }
}

// 2. Search Supabase when the user submits a query
async function searchZenithal(query) {
  if (!query || !query.trim()) return [];
  const cleanQuery = encodeURIComponent(query.trim());

  try {
    const response = await fetch(
      `${SUPABASE_URL}/rest/v1/pages?or=(title.ilike.*${cleanQuery}*,content.ilike.*${cleanQuery}*)&select=url,title,content&limit=20`,
      {
        method: "GET",
        headers: HEADERS
      }
    );

    if (!response.ok) {
      console.error("Supabase search error:", response.status);
      return [];
    }

    return await response.json();
  } catch (error) {
    console.error("Search request failed:", error);
    return [];
  }
}

// 3. Render results into your results container
function displayResults(results, query) {
  const resultsContainer = document.getElementById("results") || document.getElementById("search-results");
  if (!resultsContainer) return;

  if (results.length === 0) {
    resultsContainer.innerHTML = `<p style="color:#94a3b8; margin-top:20px;">No indexed pages found for "<strong>${query}</strong>" yet.</p>`;
    return;
  }

  resultsContainer.innerHTML = results.map(page => `
    <div style="margin-bottom: 20px; text-align: left; max-width: 700px;">
      <div style="font-size: 12px; color: #38bdf8;">${page.url}</div>
      <a href="${page.url}" target="_blank" style="font-size: 18px; color: #60a5fa; text-decoration: none; font-weight: bold;">
        ${page.title || page.url}
      </a>
      <p style="font-size: 14px; color: #cbd5e1; margin-top: 4px;">${page.content || ""}</p>
    </div>
  `).join("");
}

// 4. Connect automatically when the page loads
document.addEventListener("DOMContentLoaded", () => {
  loadLivePageCount();

  const searchInput = document.querySelector("input[type='text'], input[type='search']");
  const searchBtn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("Search Zenithal"));

  async function handleSearch(e) {
    if (e) e.preventDefault();
    if (!searchInput) return;
    const query = searchInput.value;
    const results = await searchZenithal(query);
    displayResults(results, query);
  }

  if (searchBtn) searchBtn.addEventListener("click", handleSearch);
  if (searchInput) {
    searchInput.addEventListener("keypress", (e) => {
      if (e.key === "Enter") handleSearch(e);
    });
  }
});
