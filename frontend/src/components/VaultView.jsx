import React from "react";
import BottomDock from "./BottomDock";

export default function VaultView({ onNavigate, onOpenChat }) {
  const buzzes = [
    {
      id: "alex",
      name: "Alex",
      hasDot: true,
      avatar: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=80"
    },
    {
      id: "elena",
      name: "Elena",
      hasDot: false,
      avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80"
    },
    {
      id: "marcus",
      name: "Marcus",
      hasDot: false,
      avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80"
    }
  ];

  const secureChats = [
    {
      id: "aerin",
      name: "Aerin V.",
      initials: "AV",
      time: "2m ago",
      snippet: '"The architecture exhibit downtown was..."',
      unread: true
    },
    {
      id: "miles",
      name: "Miles D.",
      initials: "MD",
      time: "1h ago",
      snippet: '"Key exchange verified."',
      unread: false
    }
  ];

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
        padding: "24px 20px 90px 20px",
        position: "relative",
        boxSizing: "border-box"
      }}
    >
      {/* Top Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: "16px",
          marginBottom: "28px"
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: "18px",
            fontWeight: "700",
            letterSpacing: "0.04em",
            fontFamily: "Inter, sans-serif"
          }}
        >
          VAULT
        </h1>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            backgroundColor: "#16161E",
            border: "1.5px solid #272732",
            borderRadius: "14px",
            padding: "5px 12px"
          }}
        >
          <span style={{ fontSize: "11px", fontWeight: "700", color: "#10B981" }}>
            🔒 E2EE ACTIVE
          </span>
        </div>
      </div>

      {/* NEW BUZZES (3) Section */}
      <div style={{ marginBottom: "36px" }}>
        <div
          style={{
            fontSize: "11px",
            fontWeight: "600",
            color: "#A1A1AA",
            letterSpacing: "0.06em",
            marginBottom: "16px"
          }}
        >
          NEW BUZZES (3)
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {buzzes.map((buzz) => (
            <div
              key={buzz.id}
              onClick={() => onOpenChat && onOpenChat(buzz.name)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                cursor: "pointer"
              }}
            >
              <div
                style={{
                  width: "64px",
                  height: "64px",
                  borderRadius: "50%",
                  backgroundColor: "#16161E",
                  border: "1.5px solid #272732",
                  position: "relative",
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                  backgroundImage: `url(${buzz.avatar})`
                }}
              >
                {buzz.hasDot && (
                  <span
                    style={{
                      position: "absolute",
                      top: "2px",
                      right: "2px",
                      width: "10px",
                      height: "10px",
                      borderRadius: "50%",
                      backgroundColor: "#10B981",
                      border: "2px solid #0D0D11"
                    }}
                  />
                )}
              </div>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: "600",
                  color: "#FFFFFF",
                  fontFamily: "Inter, sans-serif"
                }}
              >
                {buzz.name}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ACTIVE SECURE CHATS Section */}
      <div>
        <div
          style={{
            fontSize: "11px",
            fontWeight: "600",
            color: "#A1A1AA",
            letterSpacing: "0.06em",
            marginBottom: "14px"
          }}
        >
          ACTIVE SECURE CHATS
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {secureChats.map((chat) => (
            <div
              key={chat.id}
              onClick={() => onOpenChat && onOpenChat(chat.name)}
              style={{
                width: "100%",
                height: "80px",
                backgroundColor: "#16161E",
                border: "1.5px solid #272732",
                borderRadius: "20px",
                padding: "16px",
                display: "flex",
                alignItems: "center",
                gap: "14px",
                cursor: "pointer",
                boxSizing: "border-box",
                transition: "all 0.2s ease"
              }}
            >
              {/* Initials Circle */}
              <div
                style={{
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "#272732",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "14px",
                  fontWeight: "700",
                  color: "#FFFFFF",
                  flexShrink: 0
                }}
              >
                {chat.initials}
              </div>

              {/* Chat details */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "4px"
                  }}
                >
                  <span
                    style={{
                      fontSize: "15px",
                      fontWeight: "600",
                      color: "#FFFFFF",
                      fontFamily: "Inter, sans-serif"
                    }}
                  >
                    {chat.name}
                  </span>
                  <span style={{ fontSize: "11px", color: "#A1A1AA" }}>
                    {chat.time}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: "13px",
                    color: "#8E8E93",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap"
                  }}
                >
                  {chat.snippet}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Persistent Bottom Dock */}
      <BottomDock activeTab="vault" onSelectTab={onNavigate} />
    </div>
  );
}
