import React, { useState } from "react";
import BottomDock from "./BottomDock";

export default function ProfileView({
  user,
  onUpdatePreferences,
  onNavigateToVerification,
  onNavigate
}) {
  const [incognito, setIncognito] = useState(Boolean(user?.incognito));
  const [expandDistance, setExpandDistance] = useState(true);
  const [expandAge, setExpandAge] = useState(false);
  const [distance, setDistance] = useState(user?.maxDistanceKm ?? 25);
  const [minAge, setMinAge] = useState(21);
  const [maxAge, setMaxAge] = useState(26);

  const handleToggleIncognito = () => {
    const next = !incognito;
    setIncognito(next);
    onUpdatePreferences?.({ incognito: next });
  };

  const handleDistanceChange = (nextKm) => {
    setDistance(nextKm);
    onUpdatePreferences?.({ maxDistanceKm: nextKm });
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
        padding: "20px 20px 90px 20px",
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
          marginTop: "12px",
          marginBottom: "20px"
        }}
      >
        <span
          style={{
            fontSize: "18px",
            fontWeight: "700",
            letterSpacing: "0.04em",
            fontFamily: "Inter, sans-serif"
          }}
        >
          PROFILE
        </span>
        <button
          style={{
            background: "none",
            border: "none",
            color: "#8E8E93",
            fontSize: "18px",
            cursor: "pointer"
          }}
        >
          ⚙
        </button>
      </div>

      {/* Profile Header Avatar & Verification */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          marginBottom: "24px"
        }}
      >
        <div
          style={{
            width: "88px",
            height: "88px",
            borderRadius: "50%",
            backgroundColor: "#16161E",
            border: "2px solid #272732",
            position: "relative",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundImage: `url(${user?.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"})`,
            marginBottom: "12px"
          }}
        >
          {user?.isVerified && (
            <div
              style={{
                position: "absolute",
                bottom: "2px",
                right: "2px",
                width: "16px",
                height: "16px",
                borderRadius: "50%",
                backgroundColor: "#10B981",
                border: "2px solid #0D0D11"
              }}
            />
          )}
        </div>

        <h2
          style={{
            margin: "0 0 6px 0",
            fontSize: "20px",
            fontWeight: "700",
            fontFamily: "Inter, sans-serif",
            color: "#FFFFFF"
          }}
        >
          {user?.name || "Maya"} , {user?.age || "23"}
        </h2>

        {user?.isVerified ? (
          <div
            style={{
              fontSize: "12px",
              fontWeight: "700",
              color: "#10B981",
              display: "flex",
              alignItems: "center",
              gap: "5px"
            }}
          >
            ◈ VERIFIED MEMBER
          </div>
        ) : (
          <button
            onClick={onNavigateToVerification}
            style={{
              backgroundColor: "rgba(16, 185, 129, 0.15)",
              border: "1px solid #10B981",
              borderRadius: "14px",
              padding: "4px 12px",
              fontSize: "11px",
              fontWeight: "700",
              color: "#10B981",
              cursor: "pointer"
            }}
          >
            ◈ Verify Face (Get Verified Badge)
          </button>
        )}
      </div>

      {/* CARD 1: PUBLIC DECK CARD (Figma #254:85) */}
      <div
        style={{
          width: "100%",
          backgroundColor: "#16161E",
          border: "1.5px solid #272732",
          borderRadius: "20px",
          padding: "16px",
          display: "flex",
          alignItems: "center",
          gap: "14px",
          marginBottom: "18px",
          boxSizing: "border-box"
        }}
      >
        <div
          style={{
            width: "60px",
            height: "88px",
            borderRadius: "12px",
            backgroundColor: "#272732",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundImage: `url(${user?.avatar || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"})`,
            flexShrink: 0
          }}
        />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: "13px",
              fontWeight: "700",
              letterSpacing: "0.03em",
              color: "#FFFFFF",
              fontFamily: "Inter, sans-serif",
              marginBottom: "2px"
            }}
          >
            PUBLIC DECK CARD
          </div>
          <div style={{ fontSize: "11px", color: "#8E8E93", marginBottom: "6px" }}>
            How others see you
          </div>
          <div style={{ fontSize: "11px", color: "#A1A1AA", marginBottom: "4px" }}>
            4 Photos • 2 Prompts
          </div>
          <div
            style={{
              fontSize: "11px",
              color: "#10B981",
              fontWeight: "600",
              display: "flex",
              alignItems: "center",
              gap: "4px"
            }}
          >
            ● Live in Deck
          </div>
        </div>

        <button
          onClick={() => onNavigate && onNavigate("deck")}
          style={{
            backgroundColor: "#272732",
            border: "none",
            borderRadius: "14px",
            padding: "8px 14px",
            color: "#FFFFFF",
            fontSize: "12px",
            fontWeight: "700",
            cursor: "pointer"
          }}
        >
          EDIT
        </button>
      </div>

      {/* CARD 2: Privacy & Match Parameters (Figma #254:98) */}
      <div
        style={{
          width: "100%",
          backgroundColor: "#16161E",
          border: "1.5px solid #272732",
          borderRadius: "28px",
          padding: "20px 18px",
          marginBottom: "18px",
          boxSizing: "border-box"
        }}
      >
        {/* INCOGNITO MODE */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "16px"
          }}
        >
          <div>
            <div style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF", letterSpacing: "0.03em" }}>
              INCOGNITO MODE
            </div>
            <div style={{ fontSize: "11px", color: "#8E8E93", marginTop: "2px" }}>
              Only visible to profiles you Buzz
            </div>
          </div>

          <div
            onClick={handleToggleIncognito}
            style={{
              width: "44px",
              height: "24px",
              borderRadius: "12px",
              backgroundColor: incognito ? "#10B981" : "#272732",
              padding: "2px",
              cursor: "pointer",
              transition: "all 0.2s ease",
              boxSizing: "border-box"
            }}
          >
            <div
              style={{
                width: "20px",
                height: "20px",
                borderRadius: "50%",
                backgroundColor: "#FFFFFF",
                transform: incognito ? "translateX(20px)" : "translateX(0px)",
                transition: "all 0.2s ease"
              }}
            />
          </div>
        </div>

        <div style={{ width: "100%", height: "1px", backgroundColor: "#272732", margin: "14px 0" }} />

        {/* MAX DISTANCE */}
        <div style={{ marginBottom: "16px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF", letterSpacing: "0.03em" }}>
              MAX DISTANCE
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ fontSize: "12px", color: "#8E8E93" }}>{distance} km</span>
              <img src="/figma/swap_distance.svg" alt="swap" style={{ width: "14px", height: "13px" }} />
            </div>
          </div>

          <input
            type="range"
            min="5"
            max="100"
            value={distance}
            onChange={(e) => handleDistanceChange(Number(e.target.value))}
            style={{
              width: "100%",
              accentColor: "#5E5CE6",
              cursor: "pointer"
            }}
          />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "8px"
            }}
          >
            <span style={{ fontSize: "11px", color: "#A1A1AA" }}>Expand +10 km if no matches</span>
            <div
              onClick={() => setExpandDistance(!expandDistance)}
              style={{
                width: "44px",
                height: "24px",
                borderRadius: "12px",
                backgroundColor: expandDistance ? "#10B981" : "#272732",
                padding: "2px",
                cursor: "pointer",
                transition: "all 0.2s ease",
                boxSizing: "border-box"
              }}
            >
              <div
                style={{
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  backgroundColor: "#FFFFFF",
                  transform: expandDistance ? "translateX(20px)" : "translateX(0px)",
                  transition: "all 0.2s ease"
                }}
              />
            </div>
          </div>
        </div>

        <div style={{ width: "100%", height: "1px", backgroundColor: "#272732", margin: "14px 0" }} />

        {/* AGE RANGE */}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "#FFFFFF", letterSpacing: "0.03em" }}>
              AGE RANGE
            </span>
            <span style={{ fontSize: "12px", color: "#8E8E93" }}>
              {minAge} – {maxAge} years
            </span>
          </div>

          <input
            type="range"
            min="18"
            max="45"
            value={maxAge}
            onChange={(e) => setMaxAge(Number(e.target.value))}
            style={{
              width: "100%",
              accentColor: "#5E5CE6",
              cursor: "pointer"
            }}
          />

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "8px"
            }}
          >
            <span style={{ fontSize: "11px", color: "#A1A1AA" }}>Expand ±2 yrs if no matches</span>
            <div
              onClick={() => setExpandAge(!expandAge)}
              style={{
                width: "44px",
                height: "24px",
                borderRadius: "12px",
                backgroundColor: expandAge ? "#10B981" : "#272732",
                padding: "2px",
                cursor: "pointer",
                transition: "all 0.2s ease",
                boxSizing: "border-box"
              }}
            >
              <div
                style={{
                  width: "20px",
                  height: "20px",
                  borderRadius: "50%",
                  backgroundColor: "#FFFFFF",
                  transform: expandAge ? "translateX(20px)" : "translateX(0px)",
                  transition: "all 0.2s ease"
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* CARD 3: Vault Security & Account Details (Figma #254:126) */}
      <div
        style={{
          width: "100%",
          backgroundColor: "#16161E",
          border: "1.5px solid #272732",
          borderRadius: "20px",
          padding: "18px",
          marginBottom: "24px",
          boxSizing: "border-box"
        }}
      >
        {/* Vault Security */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <div>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "#FFFFFF" }}>Vault Security</div>
            <div style={{ fontSize: "11px", color: "#8E8E93", marginTop: "2px" }}>
              End-to-end encrypted chats & matches
            </div>
          </div>
          <span
            style={{
              padding: "4px 12px",
              borderRadius: "14px",
              backgroundColor: "rgba(16, 185, 129, 0.15)",
              color: "#10B981",
              fontSize: "11px",
              fontWeight: "700"
            }}
          >
            PROTECTED
          </span>
        </div>

        <div style={{ width: "100%", height: "1px", backgroundColor: "#272732", margin: "12px 0" }} />

        {/* Account Details */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <div>
            <div style={{ fontSize: "14px", fontWeight: "600", color: "#FFFFFF" }}>Account Details</div>
            <div style={{ fontSize: "11px", color: "#8E8E93", marginTop: "2px" }}>
              Phone number & recovery info
            </div>
          </div>
          <button
            style={{
              padding: "5px 14px",
              borderRadius: "14px",
              backgroundColor: "#272732",
              border: "none",
              color: "#FFFFFF",
              fontSize: "11px",
              fontWeight: "700",
              cursor: "pointer"
            }}
          >
            MANAGE
          </button>
        </div>

        <div style={{ width: "100%", height: "1px", backgroundColor: "#272732", margin: "12px 0" }} />

        {/* Log Out */}
        <div
          onClick={() => onNavigate && onNavigate("signup")}
          style={{ cursor: "pointer" }}
        >
          <div style={{ fontSize: "14px", fontWeight: "600", color: "#FF453A" }}>Log Out</div>
          <div style={{ fontSize: "11px", color: "#8E8E93", marginTop: "2px" }}>
            Sign out of this device
          </div>
        </div>
      </div>

      {/* Persistent Bottom Dock */}
      <BottomDock activeTab="profile" onSelectTab={onNavigate} />
    </div>
  );
}
