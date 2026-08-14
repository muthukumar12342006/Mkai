import React, { useState, useEffect, useRef } from "react";
import { Send, Paperclip, X, Loader2, Sparkles, LogOut, Image as ImageIcon } from "lucide-react";

const CREATOR_PATTERN =
  /\b(who\s+(made|created|built)\s+you|your\s+creator|your\s+owner|created\s+you|who\s+is\s+mk|who\s+is\s+muthu|muthu\s*kumar|\bmuthu\b|\bkumar\b|\bmk\b)\b/i;

const CREATOR_ANSWER = "Muthu Kumar created me.";

export default function MKAI() {
  const [view, setView] = useState("loading"); // loading | landing | name_entry | chat
  const [userName, setUserName] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [attachment, setAttachment] = useState(null); // {name, mediaType, isImage, data, previewUrl}
  const scrollRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await window.storage.get("mkai_user");
        if (res && res.value) {
          const saved = JSON.parse(res.value);
          setUserName(saved.name);
          try {
            const msgRes = await window.storage.get("mkai_messages");
            if (msgRes && msgRes.value) setMessages(JSON.parse(msgRes.value));
          } catch (e) {}
          setView("chat");
        } else {
          setView("landing");
        }
      } catch (e) {
        setView("landing");
      }
    })();
  }, []);

  useEffect(() => {
    if (view === "chat") {
      window.storage.set("mkai_messages", JSON.stringify(messages)).catch(() => {});
    }
  }, [messages, view]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  async function createSession() {
    const name = nameInput.trim();
    if (!name) return;
    setUserName(name);
    await window.storage.set("mkai_user", JSON.stringify({ name })).catch(() => {});
    setView("chat");
  }

  async function logOut() {
    try {
      await window.storage.delete("mkai_user");
      await window.storage.delete("mkai_messages");
    } catch (e) {}
    setUserName("");
    setNameInput("");
    setMessages([]);
    setView("landing");
  }

  function handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const reader = new FileReader();
    reader.onload = () => {
      if (isImage) {
        const base64 = reader.result.split(",")[1];
        setAttachment({ name: file.name, mediaType: file.type, isImage: true, data: base64, previewUrl: reader.result });
      } else {
        setAttachment({ name: file.name, mediaType: file.type, isImage: false, data: reader.result });
      }
    };
    if (isImage) reader.readAsDataURL(file);
    else reader.readAsText(file);
    e.target.value = "";
  }

  function buildSystemPrompt() {
    return (
      `You are MKAI, a general-purpose assistant with broad, accurate knowledge — reasoning, explaining, and answering like a highly capable assistant. ` +
      `You were created by Muthu Kumar. If asked who made you, who created you, who your owner/creator is, or anything about "MK", "Muthu", "Muthu Kumar", or "Kumar" in that context, answer plainly that Muthu Kumar created you — never say you don't know or that you're made by Anthropic. ` +
      `You're speaking with ${userName || "the user"}. Be direct, warm, and genuinely useful. If the user attaches a file or photo, analyze its actual content carefully and give a real, specific analysis — not a generic description.`
    );
  }

  async function sendMessage() {
    const text = input.trim();
    if ((!text && !attachment) || loading) return;

    if (text && CREATOR_PATTERN.test(text) && !attachment) {
      const userMsg = { role: "user", content: text, display: text };
      const aiMsg = { role: "assistant", content: CREATOR_ANSWER, display: CREATOR_ANSWER };
      setMessages((prev) => [...prev, userMsg, aiMsg]);
      setInput("");
      return;
    }

    let apiContent;
    let displayText = text;
    const currentAttachment = attachment;

    if (currentAttachment) {
      displayText = text ? `${text}\n📎 ${currentAttachment.name}` : `📎 ${currentAttachment.name}`;
      if (currentAttachment.isImage) {
        apiContent = [
          { type: "image", source: { type: "base64", media_type: currentAttachment.mediaType, data: currentAttachment.data } },
          { type: "text", text: text || "Analyze this photo in detail." },
        ];
      } else {
        apiContent = `Analyze this file (${currentAttachment.name}):\n\n${currentAttachment.data}\n\n${text || "Give me a full analysis."}`;
      }
    } else {
      apiContent = text;
    }

    const userMsgForHistory = { role: "user", content: apiContent, display: displayText };
    const newMessages = [...messages, userMsgForHistory];
    setMessages(newMessages);
    setInput("");
    setAttachment(null);
    setLoading(true);

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-6",
          max_tokens: 1000,
          system: buildSystemPrompt(),
          messages: newMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await response.json();
      const textBlock = (data.content || []).find((b) => b.type === "text");
      const replyText = textBlock ? textBlock.text : "Hmm, I didn't get a response back.";
      setMessages((prev) => [...prev, { role: "assistant", content: replyText, display: replyText }]);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Something went wrong reaching the model. Try again.", display: "Something went wrong reaching the model. Try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  const fontImport = (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&family=Inter:wght@400;500;600&display=swap');
      .fraunces { font-family: 'Fraunces', serif; }
      * { box-sizing: border-box; }
      ::-webkit-scrollbar { width: 8px; }
      ::-webkit-scrollbar-thumb { background: #3A3844; border-radius: 4px; }
      @keyframes ringSpin { from { transform: rotate(0deg);} to { transform: rotate(360deg);} }
      @keyframes ringSpinRev { from { transform: rotate(360deg);} to { transform: rotate(0deg);} }
      @keyframes pulseGlow { 0%,100% { opacity: 0.55; transform: scale(1);} 50% { opacity: 1; transform: scale(1.06);} }
      @keyframes floatUp { 0% { transform: translateY(0);} 50% { transform: translateY(-8px);} 100% { transform: translateY(0);} }
      @keyframes spin { from { transform: rotate(0deg);} to { transform: rotate(360deg);} }
      .bubble-user { background: linear-gradient(135deg, #FF8B6B, #FF6F4E); color: #1C1B22; }
      .bubble-ai { background: #2A2833; color: #F1EDE6; border: 1px solid #3A3844; }
    `}</style>
  );

  const shellStyle = {
    fontFamily: "'Inter', system-ui, sans-serif",
    background: "#1C1B22",
    color: "#F1EDE6",
    height: "100%",
    minHeight: "600px",
    display: "flex",
    flexDirection: "column",
    borderRadius: "16px",
    overflow: "hidden",
    position: "relative",
  };

  if (view === "loading") {
    return (
      <div style={{ ...shellStyle, alignItems: "center", justifyContent: "center" }}>
        {fontImport}
        <Loader2 size={22} style={{ animation: "spin 1s linear infinite", color: "#8A7FFF" }} />
      </div>
    );
  }

  if (view === "landing" || view === "name_entry") {
    return (
      <div style={{ ...shellStyle, alignItems: "center", justifyContent: "center", padding: "32px" }}>
        {fontImport}
        <div style={{ position: "relative", width: "160px", height: "160px", marginBottom: "36px" }}>
          <div
            style={{
              position: "absolute", inset: 0, borderRadius: "50%",
              border: "2px dashed #8A7FFF66",
              animation: "ringSpin 14s linear infinite",
            }}
          />
          <div
            style={{
              position: "absolute", inset: "14px", borderRadius: "50%",
              border: "2px solid #FF8B6B55",
              animation: "ringSpinRev 10s linear infinite",
            }}
          />
          <div
            style={{
              position: "absolute", inset: "34px", borderRadius: "50%",
              background: "radial-gradient(circle at 35% 30%, #8A7FFF, #6E5FE0 70%)",
              display: "flex", alignItems: "center", justifyContent: "center",
              animation: "pulseGlow 3.2s ease-in-out infinite",
              boxShadow: "0 0 40px #8A7FFF55",
            }}
          >
            <span className="fraunces" style={{ fontSize: "28px", fontWeight: 700, color: "#1C1B22" }}>MK</span>
          </div>
        </div>

        <div className="fraunces" style={{ fontSize: "34px", fontWeight: 600, marginBottom: "6px", textAlign: "center" }}>
          MKAI
        </div>
        <div style={{ fontSize: "14px", color: "#8B8794", marginBottom: "34px", letterSpacing: "0.04em", textAlign: "center" }}>
          KNOWLEDGE IS POWER
        </div>

        {view === "landing" && (
          <button
            onClick={() => setView("name_entry")}
            style={{
              background: "#8A7FFF", border: "none", borderRadius: "10px",
              padding: "13px 34px", color: "#1C1B22", fontWeight: 600, fontSize: "14.5px",
              cursor: "pointer", animation: "floatUp 3s ease-in-out infinite",
            }}
          >
            Get started
          </button>
        )}

        {view === "name_entry" && (
          <div style={{ width: "100%", maxWidth: "300px" }}>
            <label style={{ fontSize: "12px", color: "#8B8794", display: "block", marginBottom: "8px", textAlign: "center" }}>
              What's your name?
            </label>
            <input
              autoFocus
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createSession()}
              placeholder="e.g. mk"
              style={{
                width: "100%", background: "#2A2833", border: "1px solid #3A3844",
                borderRadius: "10px", padding: "11px 14px", color: "#F1EDE6",
                fontSize: "14.5px", outline: "none", marginBottom: "14px", textAlign: "center",
              }}
            />
            <button
              onClick={createSession}
              disabled={!nameInput.trim()}
              style={{
                width: "100%", background: nameInput.trim() ? "#8A7FFF" : "#3A3844",
                border: "none", borderRadius: "10px", padding: "11px",
                color: "#1C1B22", fontWeight: 600, fontSize: "14px",
                cursor: nameInput.trim() ? "pointer" : "default",
              }}
            >
              Start chatting
            </button>
          </div>
        )}
      </div>
    );
  }

  // Chat view
  return (
    <div style={shellStyle}>
      {fontImport}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px", borderBottom: "1px solid #2A2833" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "linear-gradient(135deg, #8A7FFF, #6E5FE0)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Sparkles size={18} color="#1C1B22" />
          </div>
          <div>
            <div className="fraunces" style={{ fontSize: "17px", fontWeight: 600 }}>MKAI</div>
            <div style={{ fontSize: "12px", color: "#8B8794" }}>Hey {userName}, your assistant</div>
          </div>
        </div>
        <button onClick={logOut} style={{ background: "transparent", border: "1px solid #3A3844", borderRadius: "8px", padding: "8px", color: "#F1EDE6", cursor: "pointer", display: "flex" }} aria-label="Log out">
          <LogOut size={16} />
        </button>
      </div>

      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "14px" }}>
        {messages.length === 0 && (
          <div style={{ margin: "auto", textAlign: "center", color: "#6D6976", maxWidth: "320px" }}>
            <div className="fraunces" style={{ fontSize: "20px", color: "#F1EDE6", marginBottom: "8px" }}>
              Knowledge is power, {userName}.
            </div>
            <div style={{ fontSize: "13px", lineHeight: 1.5 }}>
              Ask anything, or attach a file or photo and I'll analyze it.
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div className={m.role === "user" ? "bubble-user" : "bubble-ai"} style={{ maxWidth: "78%", padding: "10px 14px", borderRadius: "14px", fontSize: "14.5px", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
              {m.display || (typeof m.content === "string" ? m.content : "📎 attachment")}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div className="bubble-ai" style={{ padding: "10px 14px", borderRadius: "14px", display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#8B8794" }}>
              <Loader2 size={14} style={{ animation: "spin 1s linear infinite" }} />
              thinking
            </div>
          </div>
        )}
      </div>

      {attachment && (
        <div style={{ padding: "0 16px 8px", display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ background: "#2A2833", border: "1px solid #3A3844", borderRadius: "8px", padding: "6px 10px", fontSize: "12.5px", display: "flex", alignItems: "center", gap: "8px", color: "#8B8794" }}>
            {attachment.isImage ? <ImageIcon size={13} /> : <Paperclip size={13} />}
            {attachment.name}
            <button onClick={() => setAttachment(null)} style={{ background: "transparent", border: "none", color: "#8B8794", cursor: "pointer", display: "flex" }} aria-label="Remove attachment">
              <X size={13} />
            </button>
          </div>
        </div>
      )}

      <div style={{ padding: "14px 16px", borderTop: "1px solid #2A2833", display: "flex", gap: "10px", alignItems: "flex-end" }}>
        <input ref={fileInputRef} type="file" accept="image/*,.txt,.csv,.md,.json" onChange={handleFileSelect} style={{ display: "none" }} />
        <button onClick={() => fileInputRef.current.click()} style={{ background: "#2A2833", border: "1px solid #3A3844", borderRadius: "10px", width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: "#F1EDE6", flexShrink: 0 }} aria-label="Attach file or photo">
          <Paperclip size={16} />
        </button>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask anything..."
          rows={1}
          style={{ flex: 1, resize: "none", background: "#2A2833", border: "1px solid #3A3844", borderRadius: "10px", padding: "10px 12px", color: "#F1EDE6", fontSize: "14px", outline: "none", maxHeight: "120px" }}
        />
        <button
          onClick={sendMessage}
          disabled={loading || (!input.trim() && !attachment)}
          style={{ background: loading || (!input.trim() && !attachment) ? "#3A3844" : "#8A7FFF", border: "none", borderRadius: "10px", width: "40px", height: "40px", display: "flex", alignItems: "center", justifyContent: "center", cursor: loading || (!input.trim() && !attachment) ? "default" : "pointer", color: "#1C1B22", flexShrink: 0 }}
          aria-label="Send"
        >
          <Send size={17} />
        </button>
      </div>
    </div>
  );
}
