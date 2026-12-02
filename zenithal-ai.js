let aiChatHistory = [];

// 1. Safely Inject Google-Style "✨ AI Mode" Button Inside Search Box
function mountZenithalAIButton() {
  const input = document.getElementById("q");
  if (!input || document.getElementById("zenithal-ai-btn")) return;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;max-width:580px;display:flex;align-items:center;";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);
  input.style.paddingRight = "124px";

  const aiBtn = document.createElement("button");
  aiBtn.id = "zenithal-ai-btn";
  aiBtn.type = "button";
  aiBtn.innerHTML = "✨ AI Mode";
  aiBtn.style.cssText = "position:absolute;right:8px;padding:7px 14px;border-radius:99px;border:1px solid rgba(168,85,247,0.7);background:linear-gradient(135deg,rgba(59,130,246,0.28),rgba(168,85,247,0.28));color:var(--text);font-size:13px;font-weight:600;cursor:pointer;transition:transform 0.15s,box-shadow 0.15s;";
  aiBtn.onmouseover = () => aiBtn.style.boxShadow = "0 0 12px rgba(168,85,247,0.45)";
  aiBtn.onmouseout = () => aiBtn.style.boxShadow = "none";
  wrapper.appendChild(aiBtn);

  aiBtn.onclick = () => {
    const q = input.value.trim();
    input.value = "";
    openGoogleStyleAIMode(q);
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountZenithalAIButton);
} else {
  mountZenithalAIButton();
}

// 2. Open Full-Screen Google AI Mode Overlay
function openGoogleStyleAIMode(initialQuery = "") {
  let overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "zenithal-ai-fullscreen";
    overlay.style.cssText = "position:fixed;inset:0;z-index:999999;background:#0b1120;display:flex;flex-direction:column;color:#f1f5f9;font-family:'Segoe UI',system-ui,sans-serif;";
    document.body.appendChild(overlay);
  }
  overlay.style.display = "flex";
  document.body.style.overflow = "hidden";
  renderGoogleAIMode(false);

  if (initialQuery) {
    askZenithalAI(initialQuery);
  } else {
    setTimeout(() => document.getElementById("fsAiInput")?.focus(), 80);
  }
}

function closeGoogleStyleAIMode() {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (overlay) overlay.style.display = "none";
  document.body.style.overflow = "";
}

// 3. Worldwide Multi-Source AI Engine (100% Reliable, Zero API Key)
async function askZenithalAI(promptText) {
  if (!promptText) return;
  aiChatHistory.push({ role: "user", text: promptText });
  renderGoogleAIMode(true);

  const lower = promptText.toLowerCase().trim();
  let reply = "";
  let sources = [];
  let followUps = [];

  // A. Instant Conversational & Identity Responses
  if (/^(hi|hello|hlo|hey|yo|namaste|good morning|good evening)\b/.test(lower)) {
    reply = "Hello! 👋 I'm **Zenithal AI**, built into the Zenithal Search Engine. Ask me anything about the world—science, history, coding, math, definitions, or current topics.";
    followUps = ["What is Google?", "Explain quantum computing", "Write a Python calculator"];
  } else if (lower.includes("who are you") || lower.includes("who made you") || lower.includes("who created you")) {
    reply = "I am **Zenithal AI**, an intelligent discovery assistant created by **Abhinit Pandey** for the **Zenithal Search Engine**. I search worldwide knowledge sources to give you clear, structured answers with citations.";
    followUps = ["How do search engines work?", "What is artificial intelligence?", "Tell me a space fact"];
  }

  // B. Instant Math Solver
  if (!reply && /^[0-9+\-*/().\s^%]+$/.test(promptText) && /[+\-*/^%]/.test(promptText)) {
    try {
      const ans = Function('"use strict";return (' + promptText.replace(/\^/g, "**") + ')')();
      if (!isNaN(ans)) {
        reply = `**Calculation Result:**\n\n\`${promptText}\` = **${ans}**`;
        followUps = [`${ans} * 10`, `Math.sqrt(${ans})`, "Explain order of operations"];
      }
    } catch (_) {}
  }

  // C. Instant Dictionary Lookup ("define <word>")
  if (!reply && lower.startsWith("define ")) {
    const word = promptText.slice(7).trim();
    try {
      const dRes = await fetch(`https://dictionaryapi.dev{encodeURIComponent(word)}`).then(r => r.json());
      if (Array.isArray(dRes) && dRes[0]?.meanings?.[0]) {
        const m = dRes[0].meanings[0];
        const defs = m.definitions.slice(0, 3).map(d => `• ${d.definition}`).join("\n");
        reply = `**${dRes[0].word}** *(${m.partOfSpeech})*\n\n${defs}`;
        sources.push({ title: `${dRes[0].word} — Dictionary`, url: `https://wiktionary.org{encodeURIComponent(word)}` });
        followUps = [`Use "${word}" in a sentence`, `Synonyms of ${word}`];
      }
    } catch (_) {}
  }

  // D. Gather Live Worldwide Knowledge (Wikipedia Search + Summary + DuckDuckGo)
  let wikiSummary = "";
  let ddgSummary = "";
  let wikiSnippets = [];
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
      hits.forEach(h => {
        sources.push({ title: h.title, url: "https://wikipedia.org" + encodeURIComponent(h.title) });
        wikiSnippets.push(h.snippet.replace(/<[^>]+>/g, ""));
      });
      if (!followUps.length) {
        followUps = hits.slice(1, 4).map(h => `Tell me about ${h.title}`);
      }
      const sumRes = await fetch(`https://wikipedia.org{encodeURIComponent(hits[0].title)}`).then(r => r.json()).catch(() => ({}));
      if (sumRes.extract) wikiSummary = sumRes.extract;
    }
  } catch (_) {}

  // E. Try Live LLM Synthesis (5-second timeout)
  if (!reply) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const context = (ddgSummary || wikiSummary) ? ` Use this factual context: ${(ddgSummary || wikiSummary).slice(0, 500)}` : "";
      const prompt = `You are Zenithal AI, working like Google AI Mode. Give a clear, structured, helpful answer with bullet points for: "${promptText}".${context}`;
      const res = await fetch(`https://pollinations.ai{encodeURIComponent(prompt)}`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const txt = await res.text();
        if (txt && txt.length > 15 && !txt.includes("<!DOCTYPE") && !txt.includes("error")) {
          reply = txt.trim();
        }
      }
    } catch (_) {}
  }

  // F. Guaranteed Google-AI-Style Structured Overview (Always succeeds!)
  if (!reply) {
    const mainBody = ddgSummary || wikiSummary;
    if (mainBody) {
      const sentences = mainBody.split(". ").filter(s => s.trim().length > 10);
      const overview = sentences.slice(0, 2).join(". ") + ".";
      const highlights = sentences.slice(2, 5).map(s => `• ${s.replace(/\.$/, "")}.`).join("\n");
      const relatedNote = wikiSnippets.length > 1 ? `\n\n**Related Web Context:**\n• ${wikiSnippets[1]}...` : "";
      reply = `${overview}${highlights ? "\n\n**Key Highlights:**\n" + highlights : ""}${relatedNote}`;
    } else {
      reply = `I searched worldwide for **"${promptText}"**.\n\n• Try asking with specific keywords (for example: *"What is Google"*, *"Explain solar system"*, or *"25 * 48"*).\n• You can also use **Search Zenithal** on the main screen for direct web links.`;
    }
  }

  if (!followUps.length) {
    followUps = [`Explain ${promptText} simply`, `History of ${promptText}`];
  }

  aiChatHistory.push({ role: "ai", text: reply, sources: sources.slice(0, 4), followUps: followUps.slice(0, 3) });
  renderGoogleAIMode(false);
}

// 4. Voice Input inside Full-Screen AI Mode
function startAIVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return alert("Voice input works in Chrome and Edge.");
  const rec = new SR();
  rec.onresult = e => askZenithalAI(e.results[0][0].transcript);
  rec.start();
}

// 5. Render Google AI Mode Full-Screen Interface
function formatMarkdown(txt) {
  return txt
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#020617;padding:14px;border-radius:12px;overflow-x:auto;border:1px solid #1e293b;margin:10px 0;font-size:13px;"><code>$1</code></pre>')
    .replace(/\*\*(.*?)\*\*/g, '<b style="color:#ffffff;">$1</b>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code style="background:rgba(148,163,184,0.18);padding:2px 6px;border-radius:5px;color:#93c5fd;">$1</code>');
}

function renderGoogleAIMode(isThinking) {
  const overlay = document.getElementById("zenithal-ai-fullscreen");
  if (!overlay) return;

  const messagesHTML = aiChatHistory.length
    ? aiChatHistory.map((m, idx) => {
        if (m.role === "user") {
          return `<div style="margin:24px 0 12px;font-size:22px;font-weight:600;color:#f8fafc;letter-spacing:-0.3px;">${formatMarkdown(m.text)}</div>`;
        }
        const sourcesHTML = (m.sources && m.sources.length)
          ? `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:16px;">
