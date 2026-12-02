const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE"; // Optional: Add free key from ://google.com for full LLM power
let aiChatHistory = [];

// 1. Inject Modern Glowing "✨ AI Mode" Button
(function setupModernZenithalAI() {
  const input = document.getElementById("q");
  if (!input) return;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;max-width:580px;display:flex;align-items:center;";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);
  input.style.paddingRight = "120px";

  const aiBtn = document.createElement("button");
  aiBtn.type = "button";
  aiBtn.innerHTML = "✨ AI Mode";
  aiBtn.style.cssText = "position:absolute;right:8px;padding:7px 14px;border-radius:99px;border:1px solid rgba(168,85,247,0.6);background:linear-gradient(135deg,rgba(59,130,246,0.25),rgba(168,85,247,0.25));color:var(--text);font-size:13px;font-weight:600;cursor:pointer;transition:0.2s;";
  wrapper.appendChild(aiBtn);

  // Open AI Mode immediately even if search box is empty!
  aiBtn.onclick = () => {
    const q = input.value.trim();
    if (q) {
      input.value = "";
      askZenithalAI(q);
    } else {
      renderModernAI();
      setTimeout(() => document.getElementById("aiFollowUp")?.focus(), 100);
    }
  };
})();

// 2. Smart AI Engine (Works with Gemini API + Built-in Smart Fallback)
async function askZenithalAI(promptText) {
  if (!promptText) return;
  document.getElementById("homeBox").style.padding = "20px";
  aiChatHistory.push({ role: "user", parts: [{ text: promptText }] });
  renderModernAI(true);

  let reply = "";
  if (GEMINI_API_KEY && GEMINI_API_KEY !== "YOUR_GEMINI_API_KEY_HERE") {
    try {
      const res = await fetch(`https://googleapis.com{GEMINI_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: "You are Zenithal AI, a modern, friendly, and super-smart AI assistant built into the Zenithal Search Engine created by Abhinit Pandey." }] },
          contents: aiChatHistory
        })
      });
      const data = await res.json();
      reply = data.candidates?.[0]?.content?.parts?.[0]?.text || data.error?.message || "API error.";
    } catch (e) {
      reply = "⚠️ Network error connecting to Gemini API.";
    }
  } else {
    // Built-in Live Knowledge Fallback (works immediately with zero setup!)
    try {
      const wRes = await fetch(`https://wikipedia.org{encodeURIComponent(promptText)}`);
      const wData = await wRes.json();
      reply = wData.extract
        ? `Here is what I found on **${wData.title}**:\n\n${wData.extract}\n\n*(Tip: Add your free Gemini API key in \`zenithal-ai.js\` to unlock full conversational coding & chat!)*`
        : `I'm **Zenithal AI**! Right now I'm running in fast web-summary mode. Add your free Gemini API key in \`zenithal-ai.js\` so I can chat, write code, and solve any problem like a full AI assistant!`;
    } catch (e) {
      reply = "I'm ready to help! Add your free Gemini API key in `zenithal-ai.js` for full AI chat.";
    }
  }

  aiChatHistory.push({ role: "model", parts: [{ text: reply }] });
  renderModernAI(false);
}

// 3. Modern Glassmorphism Chat UI with Markdown Formatting
function formatAIText(txt) {
  return txt
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/```([\s\(\S\)]*?)```/g, '<pre style="background:#0b1120;padding:12px;border-radius:8px;overflow-x:auto;border:1px solid #334155;margin:8px 0;"><code>$1</code></pre>')
    .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code style="background:rgba(148,163,184,0.2);padding:2px 5px;border-radius:4px;">$1</code>');
}

function renderModernAI(isTyping = false) {
  const box = document.getElementById("results");
  const chatHTML = aiChatHistory.length
    ? aiChatHistory.map(m => {
        const isUser = m.role === "user";
        return `<div style="display:flex;flex-direction:column;align-items:${isUser ? 'flex-end' : 'flex-start'};margin-bottom:14px;">
          <div style="font-size:11px;color:var(--sub);margin-bottom:4px;">${isUser ? 'You' : '✨ Zenithal AI'}</div>
          <div style="max-width:85%;padding:12px 16px;border-radius:${isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px'};background:${isUser ? 'var(--accent)' : 'rgba(168,85,247,0.12)'};color:${isUser ? '#fff' : 'var(--text)'};border:1px solid ${isUser ? 'var(--accent)' : 'rgba(168,85,247,0.3)'};line-height:1.55;white-space:pre-wrap;">${formatAIText(m.parts[0].text)}</div>
        </div>`;
      }).join("")
    : `<div style="text-align:center;padding:16px;color:var(--sub);">👋 Hi! Ask me anything, generate code, or explore topics below.</div>`;

  box.innerHTML = `
    <div class="card" style="border:1px solid rgba(168,85,247,0.45);box-shadow:0 8px 30px rgba(168,85,247,0.12);border-radius:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid var(--border);">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:18px;">✨</span>
          <span style="font-weight:700;background:linear-gradient(90deg,#60a5fa,#c084fc);-webkit-background-clip:text;-webkit-text-fill-color:transparent;font-size:17px;">Zenithal AI Mode</span>
        </div>
        <button type="button" class="btn-sm" onclick="aiChatHistory=[];document.getElementById('results').innerHTML='';">✕ Close</button>
      </div>
      <div id="aiMessages" style="max-height:420px;overflow-y:auto;padding-right:4px;">
        ${chatHTML}
        ${isTyping ? `<div style="color:#c084fc;font-size:13px;padding:6px 0;">✨ Zenithal AI is thinking...</div>` : ""}
      </div>
      <div style="display:flex;gap:8px;margin-top:14px;padding-top:12px;border-top:1px solid var(--border);">
        <input type="text" id="aiFollowUp" class="box" style="padding:11px 16px;font-size:14px;border-radius:12px;" placeholder="Ask Zenithal AI anything..." onkeydown="if(event.key==='Enter'){const v=this.value.trim();this.value='';askZenithalAI(v);}">
        <button type="button" class="btn" style="border-radius:12px;background:linear-gradient(135deg,#3b82f6,#9333ea);" onclick="const el=document.getElementById('aiFollowUp');const v=el.value.trim();el.value='';askZenithalAI(v);">Send</button>
      </div>
    </div>`;
  const msgBox = document.getElementById("aiMessages");
  if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;
}
