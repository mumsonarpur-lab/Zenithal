// 1. Auto-fix Dark/Light Theme & Setup Storage
(function initTheme() {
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

// 2. Mount Google-Style "AI Mode" Pill inside Main Zenithal Search Bar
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
  aiBtn.innerHTML = `<span style="font-size:14px;">✨</span> AI Mode`;
  aiBtn.style.cssText = "position:absolute;right:8px;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:99px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:13px;font-weight:600;cursor:pointer;transition:0.2s;";
  aiBtn.onmouseover = () => aiBtn.style.borderColor = "var(--accent)";
  aiBtn.onmouseout = () => aiBtn.style.borderColor = "var(--border)";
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

// 3. Open Full-Screen Google AI Mode Experience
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

// 4. Ask About Uploaded File Feature ("📎 Ask about files")
function triggerAIFileUpload() {
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".txt,.js,.html,.css,.py,.json,.md,.csv";
  picker.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const content = ev.target.result.slice(0, 1500);
      askZenithalAI(`Summarize and explain this file (${file.name}):\n\n${content}`);
    };
    reader.readAsText(file);
  };
  picker.click();
}

// 5. Worldwide AI Answer Engine (Zero API Key + Never Fails)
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

  // Instant Math
  if (!reply && /^[0-9+\-*/().\s^%]+$/.test(promptText) && /[+\-*/^%]/.test(promptText)) {
    try {
      const ans = Function('"use strict";return (' + promptText.replace(/\^/g, "**") + ')')();
      if (!isNaN(ans)) reply = `**Result:** \`${promptText}\` = **${ans}**`;
    } catch (_) {}
  }

  // Gather Live Worldwide Sources (Wikipedia + DuckDuckGo)
  let wikiSummary = "";
  let ddgSummary = "";
  try {
    const cleanTopic = promptText.replace(/^(what is|who is|tell me about|explain|how does|why is)\s+/i, "").replace(/\?+$/, "").trim() || promptText;
    const [wSearch, ddgRes] = await Promise.all([
      fetch(`https://wikipedia.org{encodeURIComponent(cleanTopic)}`).then(r => r.json()).catch(() => ({})),
      fetch(`https://duckduckgo.com{encodeURIComponent(cleanTopic)}&format=json&no_html=1`).then(r => r.json()).catch(() => ({}))
    ]);

    if (ddgRes.AbstractText) {
      ddgSummary = ddgRes.AbstractText;
      if (ddgRes.AbstractURL) sources.push({ title: ddgRes.Heading || cleanTopic, url: ddgRes.AbstractURL });
    }
    const hits = wSearch.query?.search || [];
    if (hits.length > 0) {
      hits.forEach(h => sources.push({ title: h.title, url: "https://wikipedia.org" + encodeURIComponent(h.title) }));
      const sumRes = await fetch(`https://wikipedia.org{encodeURIComponent(hits[0].title)}`).then(r => r.json()).catch(() => ({}));
      if (sumRes.extract) wikiSummary = sumRes.extract;
    }
  } catch (_) {}

  // Try Live LLM Synthesis (5s timeout)
  if (!reply) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const hint = (ddgSummary || wikiSummary) ? ` Context: ${(ddgSummary || wikiSummary).slice(0, 450)}` : "";
      const res = await fetch(`https://pollinations.ai{encodeURIComponent("You are Zenithal AI. Answer clearly with bullet points: " + promptText + hint)}`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const txt = await res.text();
        if (txt && txt.length > 10 && !txt.includes("<!DOCTYPE")) reply = txt.trim();
      }
    } catch (_) {}
  }

  // Guaranteed Google-AI-Style Overview Fallback
  if (!reply) {
    const body = ddgSummary || wikiSummary;
    if (body) {
      const sents = body.split(". ").filter(s => s.trim().length > 8);
      const intro = sents.slice(0, 2).join(". ") + ".";
      const bullets = sents.slice(2, 5).map(s => `• ${s.replace(/\.$/, "")}.`).join("\n");
      reply = `${intro}${bullets ? "\n\n**Key Details:**\n" + bullets : ""}`;
    } else {
      reply = `I searched worldwide for **"${promptText}"**. Try asking with specific keywords (for example: *"What is Google"* or *"How do black holes form"*).`;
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
    .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#020617;color:#e2e8f0;padding:12px;border-radius:10px;overflow-x:auto;border:1px solid var(--border);margin:8px 0;"><code>$1</code></pre>')
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code style="background:rgba(148,163,184,0.2);padding:2px 6px;border-radius:5px;">$1</code>');
}

// 6. Render Exact Google AI Mode Screen (Dropdown History + Action Chips + Chat)
function renderGoogleAIMode(isThinking) {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) return;

  // Home View inside AI Mode (Exact match to your Google screenshot!)
  if (!aiChatHistory.length && !isThinking) {
    const historyRows = savedAIHistory.length
      ? savedAIHistory.slice(0, 5).map(item => `
          <div onclick="askZenithalAI('${item.replace(/'/g, "\\'")}')" style="display:flex;align-items:center;gap:12px;padding:10px 18px;cursor:pointer;font-size:14px;color:var(--text);transition:0.15s;" onmouseover="this.style.background='rgba(148,163,184,0.12)'" onmouseout="this.style.background='transparent'">
            <span style="color:var(--sub);font-size:15px;">🕒</span>
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${item}</span>
          </div>`).join("")
      : `<div style="padding:12px 18px;color:var(--sub);font-size:13px;">No recent AI Mode history yet — ask your first question above!</div>`;

    overlay.innerHTML = `
      <div style="display:flex;justify-content:flex-end;align-items:center;gap:12px;padding:16px 24px;">
        <button type="button" class="btn-sm" onclick="closeGoogleAIMode()">← Back to Search</button>
      </div>

      <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 20px 60px;">
        <div style="font-size:64px;font-weight:800;color:var(--accent);letter-spacing:-1.5px;margin-bottom:28px;">Zenithal</div>

        <!-- Google-Style Expanded AI Input Card with History -->
        <div style="width:100%;max-width:620px;background:var(--card);border:1px solid var(--border);border-radius:24px;box-shadow:0 10px 30px rgba(0,0,0,0.22);overflow:hidden;">
