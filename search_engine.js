(function () {
  let currentTab = "all";

  async function updateCount() {
    try {
      const res = await fetch("/api/search?action=count&t=" + Date.now(), { cache: "no-store" });
      const data = await res.json();
      if (data && typeof data.total_pages === "number" && data.total_pages > 0) {
        const label = "Search " + data.total_pages.toLocaleString() + " web pages";
        document.querySelectorAll("*").forEach(el => {
          if (el.children.length === 0 && el.textContent.includes("web pages")) el.textContent = label;
        });
      }
    } catch (e) {}
  }

  async function getInstantAnswer(q) {
    const low = q.toLowerCase().trim();
    if (/^[0-9+\-*/().\s]+$/.test(q)) {
      try {
        const ans = Function('"use strict";return (' + q + ')')();
        if (!isNaN(ans)) return '<div class="card"><div class="title">🧮 Zenithal Calculator</div><p style="font-size:22px;font-weight:bold;margin:8px 0 0;">' + q + ' = ' + ans + '</p></div>';
      } catch (e) {}
    }
    const p = low.split(" ");
    if (p.length === 4 && (p[2] === "to" || p[2] === "in")) {
      const v = parseFloat(p[0]), r = { km_miles: 0.621371, miles_km: 1.60934, m_cm: 100, cm_m: 0.01, kg_lbs: 2.20462, lbs_kg: 0.453592 };
      let out = p[1] === "c" && p[3] === "f" ? (v * 9 / 5) + 32 : p[1] === "f" && p[3] === "c" ? (v - 32) * 5 / 9 : (r[p[1] + "_" + p[3]] ? v * r[p[1] + "_" + p[3]] : null);
      if (out !== null && !isNaN(out)) return '<div class="card"><div class="title">⚖️ Unit Converter</div><p style="font-size:22px;font-weight:bold;margin:8px 0 0;">' + v + ' ' + p[1].toUpperCase() + ' = ' + out.toFixed(2) + ' ' + p[3].toUpperCase() + '</p></div>';
    }
    return "";
  }
  async function getExtraInstant(q) {
    const low = q.toLowerCase().trim();
    if (low.startsWith("define ")) {
      try {
        const res = await fetch("https://dictionaryapi.dev" + encodeURIComponent(q.slice(7).trim()));
        if (res.ok) {
          const d = (await res.json())[0];
          return '<div class="card"><div class="title">📖 Dictionary: ' + d.word + ' (' + d.meanings[0].partOfSpeech + ')</div><p style="margin:8px 0 0;">' + d.meanings[0].definitions[0].definition + '</p></div>';
        }
      } catch (e) {}
    }
    if (low.includes("weather")) {
      const city = low.replace("weather", "").replace("in", "").trim() || "Kolkata";
      try {
        const g = await (await fetch("https://open-meteo.com" + encodeURIComponent(city))).json();
        if (g.results && g.results[0]) {
          const loc = g.results[0];
          const w = await (await fetch("https://open-meteo.com" + loc.latitude + "&longitude=" + loc.longitude)).json();
          const cw = w.current_weather;
          return '<div class="card"><div class="title">🌤️ Live Weather — ' + loc.name + ', ' + (loc.country || '') + '</div><p style="font-size:22px;font-weight:bold;margin:8px 0 0;">' + cw.temperature + '°C • Wind ' + cw.windspeed + ' km/h</p></div>';
        }
      } catch (e) {}
    }
    return "";
  }
   async function searchMedia(q, type) {
    const cleanQ = q.replace(/\b(images?|pictures?|photos?|videos?|of)\b/gi, "").trim() || q;
    const filter = type === "videos" ? " filetype:video" : " filetype:bitmap";
    const url = "https://wikimedia.org" + encodeURIComponent(cleanQ + filter) + "&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url&iiurlwidth=400&format=json&origin=*";
    const res = await fetch(url);
    const data = await res.json();
    const pages = data.query && data.query.pages ? Object.values(data.query.pages) : [];
    const items = pages.filter(p => p.imageinfo && p.imageinfo[0]).map(p => ({
      title: p.title.replace("File:", "").replace(/\.[^/.]+$/, ""),
      thumb: p.imageinfo[0].thumburl || p.imageinfo[0].url,
      full: p.imageinfo[0].url,
      page: p.imageinfo[0].descriptionurl || p.imageinfo[0].url
    }));
    if (!items.length) return '<div class="card">No ' + type + ' found for "<b>' + cleanQ + '</b>". Try a shorter keyword!</div>';
    if (type === "videos") {
      return items.map(v => '<div class="card"><div class="title">🎬 ' + v.title + '</div><video controls src="' + v.full + '" style="width:100%;max-height:320px;border-radius:10px;margin-top:8px;"></video></div>').join("");
    }
    return '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;">' +
      items.map(img => '<a href="' + img.page + '" target="_blank" class="card" style="padding:8px;margin:0;text-decoration:none;"><img src="' + img.thumb + '" style="width:100%;height:130px;object-fit:cover;border-radius:8px;"><div style="font-size:12px;color:var(--text);margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + img.title + '</div></a>').join("") + '</div>';
  }

    const items = pages.filter(p => p.imageinfo && p.imageinfo[0]).map(p => {
      const info = p.imageinfo[0];
      const title = p.title.replace("File:", "").replace(/\.[^/.]+$/, "");
      return { title, thumb: info.thumburl || info.url, full: info.url, page: info.descriptionurl };
    });
    if (!items.length) return '<div class="card">No ' + type + ' found for "<b>' + q + '</b>".</div>';
    if (type === "videos") {
      return items.filter(i => /\.(webm|ogv|mp4)$/i.test(i.full)).map(v =>
        '<div class="card"><div class="title">🎬 ' + v.title + '</div><video controls src="' + v.full + '" style="width:100%;max-height:320px;border-radius:10px;margin-top:8px;"></video></div>'
      ).join("") || '<div class="card">No playable videos matched "<b>' + q + '</b>".</div>';
    }
    return '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px;">' +
      items.map(img => '<a href="' + img.page + '" target="_blank" class="card" style="padding:8px;margin:0;text-decoration:none;"><img src="' + img.thumb + '" style="width:100%;height:130px;object-fit:cover;border-radius:8px;"><div style="font-size:12px;color:var(--text);margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + img.title + '</div></a>').join("") + '</div>';
  }
  window.searchZenithal = async function (rawQuery) {
    const q = (rawQuery || "").trim();
    if (!q) return;
    const tabs = document.getElementById("searchTabs");
    if (tabs) tabs.style.display = "flex";
    const box = document.getElementById("results");
    box.style.display = "block";
    box.innerHTML = '<div class="card">Searching Zenithal...</div>';

    if (currentTab === "images" || currentTab === "videos") {
      try { box.innerHTML = await searchMedia(q, currentTab); }
      catch (e) { box.innerHTML = '<div class="card">Media search unavailable right now.</div>'; }
      return;
    }

    const instant = (await getInstantAnswer(q)) || (await getExtraInstant(q));
    const apiQuery = currentTab === "news" ? q + " news" : q;
    try {
      const res = await fetch("/api/search?action=search&q=" + encodeURIComponent(apiQuery) + "&t=" + Date.now(), { cache: "no-store" });
      const data = await res.json();
      const results = data.results || [];
      const webHtml = results.map(r =>
        '<div class="card"><a class="title" href="' + r.url + '" target="_blank">' + r.title + '</a>' +
        '<div style="font-size:12px;color:#34d399;margin-top:2px;word-break:break-all;">' + r.url + '</div>' +
        '<p style="color:var(--sub);margin:6px 0 0;">' + (r.snippet || '') + '</p></div>'
      ).join("");
      box.innerHTML = (instant + webHtml) || '<div class="card">No pages matched "<b>' + q + '</b>" yet.</div>';
    } catch (e) {
      box.innerHTML = instant || '<div class="card">Search error: ' + e.message + '</div>';
    }
  };

  window.runSearch = () => { const i = document.getElementById("q"); if (i) window.searchZenithal(i.value); };
  document.addEventListener("DOMContentLoaded", () => {
    updateCount(); setInterval(updateCount, 5000);
    const f = document.getElementById("searchForm");
    if (f) f.addEventListener("submit", e => { e.preventDefault(); window.runSearch(); });
  });
})();
