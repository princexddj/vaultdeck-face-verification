import React, { useState } from "react";
import BottomDock from "./BottomDock";

export default function ChatView({ onBackToProfile, onNavigate, chatUser = "Alex Johnson" }) {
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "them",
      text: "Hey! Are we still on for the meeting at 2 PM?",
      time: "10:42 AM"
    },
    {
      id: 2,
      sender: "me",
      text: "Yes, I'll be there. See you then!",
      time: "10:43 AM"
    },
    {
      id: 3,
      sender: "them",
      text: "Great! I'll send you the presentation link shortly.",
      time: "10:44 AM"
    },
    {
      id: 4,
      sender: "me",
      text: "Perfect, thanks!",
      time: "10:45 AM"
    },
    {
      id: 5,
      sender: "me",
      isVoice: true,
      duration: "0:18",
      time: "10:46 AM"
    }
  ]);
  const [inputText, setInputText] = useState("");

  const handleSend = () => {
    if (!inputText.trim()) return;
    const newMsg = {
      id: Date.now(),
      sender: "me",
      text: inputText,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    setMessages((prev) => [...prev, newMsg]);
    setInputText("");
  };

  return (
    <div
      style={{
        width: "100%",
        maxWidth: "412px",
        minHeight: "100vh",
        backgroundColor: "#0D0D11",
        color: "#FFFFFF",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        boxSizing: "border-box"
      }}
    >
      {/* Header (Figma #254:3) */}
      <div
        style={{
          width: "100%",
          padding: "16px 16px 12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid #16D447FA",
          backgroundColor: "#0D0D11",
          position: "sticky",
          top: 0,
          zIndex: 20,
          boxSizing: "border-box"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            onClick={onBackToProfile}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              display: "flex",
              alignItems: "center"
            }}
          >
            <img src="/figma/back_icon.svg" alt="Back" style={{ width: "32px", height: "32px" }} />
          </button>

          {/* Avatar with online indicator */}
          <div style={{ position: "relative", width: "44px", height: "44px" }}>
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                backgroundColor: "#16161E",
                border: "2px solid #272732",
                backgroundSize: "cover",
                backgroundPosition: "center",
                backgroundImage:
                  'url("https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=80")'
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: "0px",
                right: "0px",
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "#10B981"
              }}
            />
          </div>

          <div>
            <div
              style={{
                fontSize: "17px",
                fontWeight: "600",
                fontFamily: "Inter, sans-serif",
                color: "#FFFFFF"
              }}
            >
              {chatUser}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
              <span
                style={{
                  fontSize: "9px",
                  fontWeight: "700",
                  color: "#10B981",
                  letterSpacing: "0.02em"
                }}
              >
                🔒 E2EE ACTIVE
              </span>
            </div>
          </div>
        </div>

        <button
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "4px",
            display: "flex",
            alignItems: "center"
          }}
        >
          <img src="/figma/more_vertical.svg" alt="More" style={{ width: "20px", height: "20px" }} />
        </button>
      </div>

      {/* Chat Messages Content (Figma #254:15) */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "16px 16px 140px 16px",
          display: "flex",
          flexDirection: "column",
          gap: "16px"
        }}
      >
        {/* Date Divider */}
        <div style={{ display: "flex", justifyContent: "center", margin: "8px 0" }}>
          <span
            style={{
              fontSize: "12px",
              fontWeight: "500",
              color: "#71717A",
              textTransform: "uppercase",
              letterSpacing: "0.05em"
            }}
          >
            Today
          </span>
        </div>

        {messages.map((msg) => {
          const isMe = msg.sender === "me";

          if (msg.isVoice) {
            return (
              <div
                key={msg.id}
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  alignItems: "flex-end",
                  gap: "6px"
                }}
              >
                <div
                  style={{
                    width: "164px",
                    padding: "12px 16px",
                    backgroundColor: "#16161E",
                    border: "1px solid #272732",
                    borderRadius: "12px 4px 12px 12px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    boxSizing: "border-box"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <img src="/figma/mic.svg" alt="mic" style={{ width: "16px", height: "16px" }} />
                    {/* Audio Waveform Bars */}
                    <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                      <span style={{ width: "3px", height: "8px", backgroundColor: "#10B981", borderRadius: "2px" }} />
                      <span style={{ width: "3px", height: "14px", backgroundColor: "#10B981", borderRadius: "2px" }} />
                      <span style={{ width: "3px", height: "10px", backgroundColor: "#10B981", borderRadius: "2px" }} />
                      <span style={{ width: "3px", height: "18px", backgroundColor: "#10B981", borderRadius: "2px" }} />
                      <span style={{ width: "3px", height: "12px", backgroundColor: "#10B981", borderRadius: "2px" }} />
                      <span style={{ width: "3px", height: "8px", backgroundColor: "#10B981", borderRadius: "2px" }} />
                    </div>
                    <span style={{ fontSize: "12px", color: "#FFFFFF", fontWeight: "500" }}>{msg.duration}</span>
                  </div>
                  <div style={{ fontSize: "10px", color: "#71717A", textAlign: "right" }}>{msg.time}</div>
                </div>
              </div>
            );
          }

          return (
            <div
              key={msg.id}
              style={{
                display: "flex",
                justifyContent: isMe ? "flex-end" : "flex-start",
                alignItems: "flex-end",
                gap: "6px"
              }}
            >
              <div
                style={{
                  maxWidth: "280px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px"
                }}
              >
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: isMe ? "14px 4px 14px 14px" : "4px 14px 14px 14px",
                    backgroundColor: isMe ? "#16161E" : "#272732",
                    border: isMe ? "1px solid #272732" : "none",
                    color: "#FFFFFF",
                    fontSize: "14px",
                    lineHeight: "20px"
                  }}
                >
                  {msg.text}
                </div>
                <div
                  style={{
                    fontSize: "10px",
                    color: "#71717A",
                    textAlign: isMe ? "right" : "left",
                    padding: "0 4px"
                  }}
                >
                  {msg.time}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Area (Figma #254:65) */}
      <div
        style={{
          position: "fixed",
          bottom: "68px",
          width: "100%",
          maxWidth: "412px",
          padding: "10px 14px",
          backgroundColor: "#0D0D11",
          borderTop: "1px solid #16D447FA",
          display: "flex",
          alignItems: "center",
          gap: "10px",
          boxSizing: "border-box",
          zIndex: 20
        }}
      >
        {/* Attach Button */}
        <button
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "50%",
            backgroundColor: "#1E1E2A",
            border: "none",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0
          }}
        >
          <img src="/figma/paperclip.svg" alt="attach" style={{ width: "18px", height: "18px" }} />
        </button>

        {/* Text Input Container */}
        <div
          style={{
            flex: 1,
            height: "46px",
            backgroundColor: "#16161E",
            border: "1px solid #272732",
            borderRadius: "16px",
            display: "flex",
            alignItems: "center",
            padding: "0 12px",
            gap: "8px"
          }}
        >
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Message..."
            style={{
              flex: 1,
              background: "none",
              border: "none",
              outline: "none",
              color: "#FFFFFF",
              fontSize: "14px"
            }}
          />
          <button
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "14px",
              backgroundColor: "#16161E",
              border: "1px solid #272732",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer"
            }}
          >
            <img src="/figma/mic.svg" alt="mic" style={{ width: "14px", height: "14px" }} />
          </button>
        </div>

        {/* Send Button */}
        <button
          onClick={handleSend}
          style={{
            width: "42px",
            height: "42px",
            borderRadius: "21px",
            backgroundColor: "#16161E",
            border: "1px solid #272732",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0
          }}
        >
          <img src="/figma/send.svg" alt="send" style={{ width: "18px", height: "18px" }} />
        </button>
      </div>

      {/* Persistent Bottom Dock */}
      <BottomDock activeTab="chat" onSelectTab={onNavigate} />
    </div>
  );
}
