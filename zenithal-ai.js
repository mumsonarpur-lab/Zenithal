// Zenithal AI Mode — MIT License (c) 2026 Abhinit Pandey
(function () {
  const t = localStorage.getItem("zenithal_theme");
  document.documentElement.setAttribute("data-theme", (t === "light" || t === "white") ? "light" : "dark");
})();

let aiChatHistory = [];
let savedAIHistory = JSON.parse(localStorage.getItem("zenithal_ai_history") || "[]");

function saveToAIHistory(query) {
  if (!query) return;
  savedAIHistory = [query, ...savedAIHistory.filter(item => item !== query)].slice(0, 8);
  localStorage.setItem("zenithal_ai_history", JSON.stringify(savedAIHistory));
}

function mountZenithalAIButton() {
  const input = document.getElementById("q");
  if (!input || document.getElementById("zenithal-ai-btn")) return;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;max-width:580px;display:flex;align-items:center;";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);
  input.style.paddingRight = "125px";

  const aiBtn = document.createElement("button");
  aiBtn.id = "zenithal-ai-btn";
  aiBtn.type = "button";
  aiBtn.innerHTML = "<span>✨</span> AI Mode";
  aiBtn.style.cssText = "position:absolute;right:8px;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:99px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:13px;font-weight:600;cursor:pointer;";
  wrapper.appendChild(aiBtn);

  aiBtn.onclick = () => {
    const q = input.value.trim();
    input.value = "";
    openGoogleAIMode(q);
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountZenithalAIButton);
} else {
  mountZenithalAIButton();
}

function openGoogleAIMode(initialQuery = "") {
  let overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "zenithal-ai-fullscreen";
    overlay.style.cssText = "position:fixed;inset:0;z-index:999999;background:var(--bg);color:var(--text);display:flex;flex-direction:column;font-family:'Segoe UI',system-ui,sans-serif;overflow-y:auto;";
    document.body.appendChild(overlay);
  }
  overlay.style.display = "flex";
  document.body.style.overflow = "hidden";
  renderGoogleAIMode(false);

  if (initialQuery) {
    askZenithalAI(initialQuery);
  } else {
    setTimeout(() => document.getElementById("gAiInput")?.focus(), 80);
  }
}

function closeGoogleAIMode() {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (overlay) overlay.style.display = "none";
  document.body.style.overflow = "";
}

function triggerAIFileUpload() {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".txt,.js,.html,.css,.py,.json,.md,.csv";
  picker.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      askZenithalAI("Summarize this file (" + file.name + "):\n\n" + ev.target.result.slice(0, 1500));
    };
    reader.readAsText(file);
  };
  picker.click();
}

async function askZenithalAI(promptText) {
  if (!promptText) return;
  saveToAIHistory(promptText.slice(0, 80));
  aiChatHistory.push({ role: "user", text: promptText });
  renderGoogleAIMode(true);

  const lower = promptText.toLowerCase().trim();
  let reply = "";
  let sources = [];

  if (/^(hi|hello|hlo|hey|yo|namaste)\b/.test(lower)) {
    reply = "Hey! 👋 I'm **Zenithal AI**. Ask me anything about the world—science, history, coding, math, or any topic!";
  } else if (lower.includes("who are you") || lower.includes("who made you")) {
    reply = "I am **Zenithal AI**, built into the **Zenithal Search Engine** by **Abhinit Pandey** to answer your worldwide questions with live sources.";
  }

  if (!reply && /^[0-9+\-*/().\s^%]+$/.test(promptText) && /[+\-*/^%]/.test(promptText)) {
    try {
      const ans = Function('"use strict";return (' + promptText.replace(/\^/g, "**") + ')')();
      if (!isNaN(ans)) reply = "**Result:** `" + promptText + "` = **" + ans + "**";
    } catch (_) {}
  }

  let wikiSummary = "";
  let ddgSummary = "";
  try {
    const cleanTopic = promptText.replace(/^(what is|who is|tell me about|explain|how does|why is)\s+/i, "").replace(/\?+$/, "").trim() || promptText;
    const wHost = atob("ZW4ud2lraXBlZGlhLm9yZw==");
    const dHost = atob("YXBpLmR1Y2tkdWNrZ28uY29t");

    const [wSearch, ddgRes] = await Promise.all([
      fetch("https://" + wHost + "/w/api.php?action=query&list=search&format=json&origin=*&srlimit=3&srsearch=" + encodeURIComponent(cleanTopic)).then(r => r.json()).catch(() => ({})),
      fetch("https://" + dHost + "/?q=" + encodeURIComponent(cleanTopic) + "&format=json&no_html=1").then(r => r.json()).catch(() => ({}))
    ]);

    if (ddgRes.AbstractText) {
      ddgSummary = ddgRes.AbstractText;
      if (ddgRes.AbstractURL) sources.push({ title: ddgRes.Heading || cleanTopic, url: ddgRes.AbstractURL });
    }
    const hits = wSearch.query?.search || [];
    if (hits.length > 0) {
      hits.forEach(h => sources.push({ title: h.title, url: "https://" + wHost + "/wiki/" + encodeURIComponent(h.title) }));
      const sumRes = await fetch("https://" + wHost + "/api/rest_v1/page/summary/" + encodeURIComponent(hits[0].title)).then(r => r.json()).catch(() => ({}));
      if (sumRes.extract) wikiSummary = sumRes.extract;
    }
  } catch (_) {}

  if (!reply) {
    const body = ddgSummary || wikiSummary;
    if (body) {
      const sents = body.split(". ").filter(s => s.trim().length > 8);
      const intro = sents.slice(0, 2).join(". ") + ".";
      const bullets = sents.slice(2, 5).map(s => "• " + s.replace(/\.$/, "") + ".").join("\n");
      reply = intro + (bullets ? "\n\n**Key Details:**\n" + bullets : "");
    } else {
      reply = "I searched worldwide for **" + promptText + "**. Try asking with specific keywords (for example: *What is Google* or *How do black holes form*).";
    }
  }

  aiChatHistory.push({ role: "ai", text: reply, sources: sources.slice(0, 3) });
  renderGoogleAIMode(false);
}

function startGoogleAIVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Voice input works in Chrome and Edge.");
  const rec = new SR();
  rec.onresult = e => askZenithalAI(e.results[0][0].transcript);
  rec.start();
}

function formatMarkdown(txt) {
  return txt
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\*\*(.*?)\*\*/g, "<b>$1</b>")
    .replace(/`([^`]+)`/g, '<code style="background:rgba(148,163,184,0.2);padding:2px 6px;border-radius:5px;">$1</code>');
}

function renderGoogleAIMode(isThinking) {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) return;

  if (!aiChatHistory.length && !isThinking) {
    const historyRows = savedAIHistory.length
      ? savedAIHistory.slice(0, 5).map(item => `
          <div onclick="askZenithalAI(this.dataset.q)" data-q="${item.replace(/"/g, "&quot;")}" style="display:flex;align-items:center;gap:12px;padding:10px 18px;cursor:pointer;font-size:14px;color:var(--text);">
            <span style="color:var(--sub);">🕒</span>
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item}</span>
          </div>`).join("")
      : '<div style="padding:12px 18px;color:var(--sub);font-size:13px;">No recent AI Mode history yet — ask your first question above!</div>';

    overlay.innerHTML = `
      <div style="display:flex;justify-content:flex-end;padding:16px 24px;">
        <button type="button" class="btn-sm" onclick="closeGoogleAIMode()">← Back to Search</button>
      </div>
      <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 20px 60px;">
        <div style="font-size:64px;font-weight:800;color:var(--accent);letter-spacing:-1.5px;margin-bottom:28px;">Zenithal</div>
        <div style="width:100%;max-width:620px;background:var(--card);border:1px solid var(--border);border-radius:24px;box-shadow:0 10px 30px rgba(0,0,0,0.22);overflow:hidden;">
          <div style="display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid var(--border);">
            <button type="button" onclick="triggerAIFileUpload()" style="background:transparent;border:none;color:var(--sub);font-size:20px;cursor:pointer;">+</button>
            <input type="text" id="gAiInput" style="flex:1;background:transparent;border:none;color:var(--text);font-size:16px;outline:none;" placeholder="Ask anything" onkeydown="if(event.key==='Enter'){askZenithalAI(this.value.trim());}">
            <button type="button" onclick="startGoogleAIVoice()" style="background:transparent;border:none;color:var(--sub);font-size:17px;cursor:pointer;">🎤</button>
            <button type="button" onclick="closeGoogleAIMode()" style="background:transparent;border:none;color:var(--sub);font-size:16px;cursor:pointer;">✕</button>
          </div>
          <div style="padding:6px 0;">
            ${historyRows}
            <div onclick="localStorage.removeItem('zenithal_ai_history');savedAIHistory=[];renderGoogleAIMode(false);" style="display:flex;align-items:center;gap:12px;padding:11px 18px;cursor:pointer;font-size:13px;color:var(--accent);font-weight:600;border-top:1px solid rgba(148,163,184,0.12);">
              <span>☰</span>
              <span>Clear AI Mode history</span>
            </div>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:20px;">
          <button type="button" class="chip" onclick="askZenithalAI('What is Google?')" style="border-radius:99px;padding:8px 16px;">🌐 What is Google?</button>
          <button type="button" class="chip" onclick="triggerAIFileUpload()" style="border-radius:99px;padding:8px 16px;">📎 Ask about files</button>
