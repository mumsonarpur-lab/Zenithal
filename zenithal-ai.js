// Replace with your free Gemini API key from ://google.com
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY_HERE";
let aiChatHistory = [];

// 1. Inject the "✨ AI Mode" button at the end of the search box
(function setupZenithalAIButton() {
  const input = document.getElementById("q");
  if (!input) return;

  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:relative;width:100%;max-width:580px;display:flex;align-items:center;";
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);
  input.style.paddingRight = "115px";

  const aiBtn = document.createElement("button");
  aiBtn.type = "button";
  aiBtn.innerHTML = "✨ AI Mode";
  aiBtn.style.cssText = "position:absolute;right:8px;padding:7px 14px;border-radius:99px;border:1px solid var(--accent);background:rgba(59,130,246,0.18);color:var(--text);font-size:13px;font-weight:600;cursor:pointer;";
  wrapper.appendChild(aiBtn);

  aiBtn.onclick = () => askZenithalAI(input.value.trim());
})();

// 2. Real Conversational AI Function (with chat memory)
async function askZenithalAI(promptText) {
  if (!promptText) return document.getElementById("q").focus();
  const box = document.getElementById("results");
  document.getElementById("homeBox").style.padding = "24px 20px";

  // Add user message to conversation history
  aiChatHistory.push({ role: "user", parts: [{ text: promptText }] });
  renderAIChat("✨ Zenithal AI is thinking...");

  try {
    const res = await fetch(`https://googleapis.com{GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: "You are Zenithal AI, a helpful, smart AI assistant built into the Zenithal Search Engine created by Abhinit Pandey." }] },
        contents: aiChatHistory
      })
    });

    const data = await res.json();
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "No response received. Check your API key.";
    aiChatHistory.push({ role: "model", parts: [{ text: reply }] });
    renderAIChat();
  } catch (err) {
    renderAIChat("⚠️ Could not connect to Zenithal AI. Please check your internet or API key.");
  }
}

// 3. Render Google-style AI Mode Conversation UI
function renderAIChat(statusMsg = "") {
  const box = document.getElementById("results");
  const messagesHtml = aiChatHistory.map(msg => {
    const isUser = msg.role === "user";
    return `<div style="margin-bottom:12px;padding:12px;border-radius:10px;background:${isUser ? 'rgba(59,130,246,0.15)' : 'rgba(168,85,247,0.12)'};border-left:3px solid ${isUser ? '#3b82f6' : '#a855f7'};">
      <div style="font-size:12px;font-weight:700;color:${isUser ? '#60a5fa' : '#c084fc'};margin-bottom:4px;">${isUser ? 'You' : '✨ Zenithal AI'}</div>
      <div style="white-space:pre-wrap;line-height:1.5;">${msg.parts[0].text}</div>
    </div>`;
  }).join("");

  box.innerHTML = `
    <div class="card" style="border-left:4px solid #a855f7;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="title" style="color:#c084fc;">✨ Zenithal AI Mode</span>
        <button onclick="aiChatHistory=[];document.getElementById('results').innerHTML='';" class="btn-sm">Clear Chat</button>
      </div>
      ${messagesHtml}
      ${statusMsg ? `<div style="color:var(--sub);font-size:14px;">${statusMsg}</div>` : ""}
      <div style="display:flex;gap:8px;margin-top:12px;">
        <input type="text" id="aiFollowUp" class="box" style="padding:10px 14px;font-size:14px;" placeholder="Ask a follow-up question..." onkeydown="if(event.key==='Enter'){askZenithalAI(this.value.trim());}">
        <button type="button" class="btn" style="padding:10px 16px;" onclick="askZenithalAI(document.getElementById('aiFollowUp').value.trim())">Send</button>
      </div>
    </div>`;
}
