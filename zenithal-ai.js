let aiChatHistory = [];

// 1. Add the "✨ AI Mode" pill button inside the search box
(function initZenithalAIMode() {
  const input = document.getElementById("q");
  if (!input) return;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;max-width:580px;display:flex;align-items:center;";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);
  input.style.paddingRight = "122px";

  const aiBtn = document.createElement("button");
  aiBtn.type = "button";
  aiBtn.innerHTML = "✨ AI Mode";
  aiBtn.style.cssText = "position:absolute;right:8px;padding:7px 14px;border-radius:99px;border:1px solid rgba(168,85,247,0.65);background:linear-gradient(135deg,rgba(59,130,246,0.25),rgba(168,85,247,0.25));color:var(--text);font-size:13px;font-weight:600;cursor:pointer;";
  wrapper.appendChild(aiBtn);

  aiBtn.onclick = () => {
    const q = input.value.trim();
    input.value = "";
    openFullScreenAI(q);
  };
})();

// 2. Open Full-Screen Google-Style AI Overlay
function openFullScreenAI(initialQuery = "") {
  let overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "zenithal-ai-fullscreen";
    overlay.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,0.96);backdrop-filter:blur(20px);display:flex;flex-direction:column;color:#f1f5f9;font-family:'Segoe UI',system-ui,sans-serif;";
    document.body.appendChild(overlay);
  }
  overlay.style.display = "flex";
  document.body.style.overflow = "hidden";
  renderFullScreenUI(false);

  if (initialQuery) {
    askZenithalAI(initialQuery);
  } else {
    setTimeout(() => document.getElementById("fsAiInput")?.focus(), 100);
  }
}

function closeFullScreenAI() {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (overlay) overlay.style.display = "none";
  document.body.style.overflow = "";
}

// 3. Worldwide AI Engine (Live Web Search + Instant Synthesis + Follow-ups)
async function askZenithalAI(promptText) {
  if (!promptText) return;
  aiChatHistory.push({ role: "user", text: promptText });
  renderFullScreenUI(true);

  const lower = promptText.toLowerCase().trim();
  let reply = "";
  let sources = [];
  let followUps = [];

  // Greetings & Identity
  if (/^(hi|hello|hlo|hey|yo|namaste)\b/.test(lower)) {
    reply = "Hello! 👋 I'm **Zenithal AI**. Ask me anything about the world—science, coding, history, math, or current topics.";
    followUps = ["Explain quantum computing", "Write a Python calculator", "What is artificial intelligence?"];
  } else if (lower.includes("who are you") || lower.includes("who made you")) {
    reply = "I am **Zenithal AI**, built into the **Zenithal Search Engine** by **Abhinit Pandey** to give you fast, intelligent answers from across the web.";
    followUps = ["How do search engines work?", "Latest space discoveries", "Tell me a fun science fact"];
  }

  // Instant Math
  if (!reply && /^[0-9+\-*/().\s^%]+$/.test(promptText) && /[+\-*/^%]/.test(promptText)) {
    try {
      const ans = Function('"use strict";return (' + promptText.replace(/\^/g, "**") + ')')();
      if (!isNaN(ans)) {
        reply = `**Result:** \`${promptText}\` = **${ans}**`;
        followUps = [`${ans} * 2`, `Math.sqrt(${ans})`, "Explain order of operations"];
      }
    } catch (_) {}
  }

  // Gather Live Worldwide Sources (Wikipedia + DuckDuckGo)
  let wikiSummary = "";
  let ddgSummary = "";
  try {
    const [wSearch, ddgRes] = await Promise.all([
      fetch(`https://wikipedia.org{encodeURIComponent(promptText)}`).then(r => r.json()).catch(() => ({})),
      fetch(`https://duckduckgo.com{encodeURIComponent(promptText)}&format=json&no_html=1`).then(r => r.json()).catch(() => ({}))
    ]);

    if (ddgRes.AbstractText) {
      ddgSummary = ddgRes.AbstractText;
      if (ddgRes.AbstractURL) sources.push({ title: ddgRes.Heading || promptText, url: ddgRes.AbstractURL });
    }

    const hits = wSearch.query?.search || [];
    if (hits.length > 0) {
      hits.forEach(h => sources.push({ title: h.title, url: "https://wikipedia.org" + encodeURIComponent(h.title) }));
      followUps = hits.slice(1, 3).map(h => `Tell me about ${h.title}`);
      const sumRes = await fetch(`https://wikipedia.org{encodeURIComponent(hits[0].title)}`).then(r => r.json()).catch(() => ({}));
      if (sumRes.extract) wikiSummary = sumRes.extract;
    }
  } catch (_) {}

  // Try Live AI Generation (6-second timeout)
  if (!reply) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const hint = (ddgSummary || wikiSummary) ? ` Context: ${(ddgSummary || wikiSummary).slice(0, 450)}` : "";
      const res = await fetch(`https://pollinations.ai{encodeURIComponent("You are Zenithal AI, like Google AI Mode. Give a clear, structured answer with bullet points: " + promptText + hint)}`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const txt = await res.text();
        if (txt && !txt.includes("<!DOCTYPE")) reply = txt.trim();
      }
    } catch (_) {}
  }

  // Guaranteed Google-AI-Style Structured Fallback
  if (!reply) {
    if (ddgSummary || wikiSummary) {
      const text = ddgSummary || wikiSummary;
      const parts = text.split(". ").filter(Boolean);
      const intro = parts.slice(0, 2).join(". ") + ".";
      const bullets = parts.slice(2, 5).map(s => `• ${s.replace(/\.$/, "")}.`).join("\n");
      reply = `${intro}${bullets ? "\n\n**Key Highlights:**\n" + bullets : ""}`;
    } else {
      reply = `I searched the web for **"${promptText}"**—try asking with more specific keywords (like *"What is black hole"* or *"How does photosynthesis work"*).`;
    }
  }

  if (!followUps.length) followUps = [`Explain ${promptText} in simple terms`, `Key facts about ${promptText}`];
  aiChatHistory.push({ role: "ai", text: reply, sources: sources.slice(0, 3), followUps });
  renderFullScreenUI(false);
}

// 4. Voice Input inside Full-Screen AI Mode
function startAIVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Voice input works in Chrome and Edge.");
  const rec = new SR();
  rec.onresult = e => askZenithalAI(e.results[0][0].transcript);
  rec.start();
}

// 5. Render Google AI Mode Full-Screen Layout
function formatMarkdown(txt) {
  return txt
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#020617;padding:14px;border-radius:10px;overflow-x:auto;border:1px solid #334155;margin:10px 0;"><code>$1</code></pre>')
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code style="background:rgba(148,163,184,0.2);padding:2px 6px;border-radius:4px;">$1</code>');
}

function renderFullScreenUI(isThinking) {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) return;

  const messagesHTML = aiChatHistory.length
    ? aiChatHistory.map(m => {
        if (m.role === "user") {
          return `<div style="display:flex;justify-content:flex-end;margin:18px 0;">
            <div style="background:#1e293b;border:1px solid #334155;padding:12px 18px;border-radius:20px 20px 4px 20px;max-width:75%;font-size:15px;line-height:1.5;">${formatMarkdown(m.text)}</div>
          </div>`;
        }
        const sourcesHTML = (m.sources && m.sources.length)
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;">
              ${m.sources.map(s => `<a href="${s.url}" target="_blank" style="font-size:12px;color:#93c5fd;background:rgba(59,130,246,0.12);border:1px solid rgba(59,130,246,0.35);padding:5px 12px;border-radius:99px;text-decoration:none;">🔗 ${s.title}</a>`).join("")}
            </div>`
          : "";
        const followUpsHTML = (m.followUps && m.followUps.length)
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
              ${m.followUps.map(f => `<button type="button" onclick="askZenithalAI('${f.replace(/'/g, "\\'")}')" style="font-size:12px;color:#e2e8f0;background:rgba(255,255,255,0.06);border:1px solid #334155;padding:6px 12px;border-radius:99px;cursor:pointer;">↪ ${f}</button>`).join("")}
            </div>`
          : "";

        return `<div style="margin:18px 0;padding-bottom:18px;border-bottom:1px solid rgba(148,163,184,0.15);">
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
            <span style="font-size:16px;">✨</span>
            <span style="font-weight:700;font-size:13px;background:linear-gradient(90deg,#60a5fa,#c084fc);-webkit-background-clip:text;-webkit-text-fill-color:transparent;">Zenithal AI</span>
          </div>
          <div style="font-size:15px;line-height:1.65;white-space:pre-wrap;color:#f1f5f9;">${formatMarkdown(m.text)}</div>
          ${sourcesHTML}
          ${followUpsHTML}
        </div>`;
      }).join("")
    : `<div style="text-align:center;margin:auto;padding:40px 20px;">
        <div style="font-size:36px;font-weight:800;background:linear-gradient(90deg,#60a5fa,#c084fc,#f472b6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-bottom:10px;">Meet Zenithal AI Mode</div>
        <p style="color:#94a3b8;font-size:15px;margin-bottom:24px;">Ask anything in the world—get instant AI summaries, sources, and follow-ups.</p>
        <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;">
          <button type="button" onclick="askZenithalAI('What is Google?')" style="padding:10px 16px;border-radius:99px;border:1px solid #334155;background:#1e293b;color:#f1f5f9;cursor:pointer;">🌐 What is Google?</button>
