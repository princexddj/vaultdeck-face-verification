import React from "react";

export default function BottomDock({ activeTab, onSelectTab }) {
  const tabs = [
    { id: "deck", label: "DECK" },
    { id: "vault", label: "VAULT" },
    { id: "chat", label: "CHATS" },
    { id: "profile", label: "PROFILE" }
  ];

  return (
    <div
      style={{
        position: "fixed",
        bottom: "24px",
        left: "50%",
        transform: "translateX(-50%)",
        width: "300px",
        height: "52px",
        backgroundColor: "#16161E",
        border: "1.5px solid #272732",
        borderRadius: "26px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-around",
        padding: "0 14px",
        zIndex: 50,
        boxShadow: "0 10px 25px rgba(0, 0, 0, 0.45)"
      }}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onSelectTab(tab.id)}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "4px",
              padding: "6px 8px",
              position: "relative",
              color: isActive ? "#FFFFFF" : "#8E8E93",
              transition: "all 0.2s ease"
            }}
          >
            <span
              style={{
                fontSize: "11px",
                fontWeight: isActive ? "700" : "500",
                letterSpacing: "0.06em",
                fontFamily: "Inter, sans-serif"
              }}
            >
              {tab.label}
            </span>
            {isActive && (
              <span
                style={{
                  width: "5px",
                  height: "5px",
                  borderRadius: "50%",
                  backgroundColor: "#10B981",
                  boxShadow: "0 0 6px #10B981"
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
