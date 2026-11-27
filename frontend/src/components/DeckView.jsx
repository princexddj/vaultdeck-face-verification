import React, { useState } from "react";
import BottomDock from "./BottomDock";

export default function DeckView({ user, onNavigate }) {
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [swiped, setSwiped] = useState(null); // 'left' | 'right'

  const photos = [
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80"
  ];

  const handleAction = (direction) => {
    setSwiped(direction);
    setTimeout(() => {
      setSwiped(null);
    }, 600);
  };

  const nextPhoto = (e) => {
    e.stopPropagation();
    setActivePhotoIdx((prev) => (prev + 1) % photos.length);
  };

  const prevPhoto = (e) => {
    e.stopPropagation();
    setActivePhotoIdx((prev) => (prev - 1 + photos.length) % photos.length);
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
        alignItems: "center",
        padding: "16px 16px 90px 16px",
        position: "relative",
        boxSizing: "border-box"
      }}
    >
      {/* Top Header / App Brand */}
      <div
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 12px 14px",
          borderBottom: "1px solid #16161E"
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{
              fontSize: "18px",
              fontWeight: "900",
              letterSpacing: "0.08em",
              color: "#FFFFFF",
              fontFamily: "Inter, sans-serif"
            }}
          >
            VAULTDECK
          </span>
          <span
            style={{
              fontSize: "9px",
              padding: "2px 6px",
              borderRadius: "6px",
              backgroundColor: "rgba(16, 185, 129, 0.15)",
              color: "#10B981",
              fontWeight: "700"
            }}
          >
            BIO-LOCKED
          </span>
        </div>

        <button
          onClick={() => onNavigate("verification")}
          style={{
            background: "none",
            border: "1px solid #272732",
            borderRadius: "14px",
            padding: "4px 10px",
            color: user?.isVerified ? "#10B981" : "#A5A5B2",
            fontSize: "11px",
            fontWeight: "600",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: "5px"
          }}
        >
          {user?.isVerified ? "◈ Verified" : "Verify Face"}
        </button>
      </div>

      {/* Main Profile Card (Figma Node #203:18) */}
      <div
        style={{
          width: "100%",
          maxWidth: "360px",
          height: "540px",
          backgroundColor: "#16161E",
          borderRadius: "28px",
          overflowY: "auto",
          marginTop: "16px",
          position: "relative",
          boxShadow: "0 12px 36px rgba(0,0,0,0.5)",
          transform: swiped === "left" ? "translateX(-120px) rotate(-8deg)" : swiped === "right" ? "translateX(120px) rotate(8deg)" : "none",
          opacity: swiped ? 0.3 : 1,
          transition: "all 0.35s ease",
          scrollbarWidth: "none"
        }}
      >
        {/* Photo Container */}
        <div
          onClick={nextPhoto}
          style={{
            width: "100%",
            height: "440px",
            position: "relative",
            cursor: "pointer",
            backgroundColor: "#272732",
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundImage: `url(${photos[activePhotoIdx]})`
          }}
        >
          {/* Top Photo Indicators */}
          <div
            style={{
              position: "absolute",
              top: "12px",
              left: "12px",
              right: "12px",
              display: "flex",
              gap: "6px",
              zIndex: 10
            }}
          >
            {photos.map((_, idx) => (
              <div
                key={idx}
                style={{
                  flex: 1,
                  height: "3px",
                  borderRadius: "2px",
                  backgroundColor: idx === activePhotoIdx ? "#FFFFFF" : "rgba(255, 255, 255, 0.3)",
                  transition: "background-color 0.2s"
                }}
              />
            ))}
          </div>

          {/* Gradient Overlay for Text Readability */}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: "180px",
              background: "linear-gradient(to top, #16161E 0%, rgba(22, 22, 30, 0.85) 50%, transparent 100%)",
              pointerEvents: "none"
            }}
          />

          {/* Profile Name & Location */}
          <div
            style={{
              position: "absolute",
              bottom: "16px",
              left: "20px",
              right: "20px",
              zIndex: 5
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h2
                style={{
                  margin: 0,
                  fontSize: "24px",
                  fontWeight: "700",
                  fontFamily: "Inter, sans-serif",
                  color: "#FFFFFF"
                }}
              >
                Maya , 23
              </h2>
              <span
                style={{
                  fontSize: "11px",
                  color: "#10B981",
                  fontWeight: "700",
                  display: "flex",
                  alignItems: "center",
                  gap: "3px"
                }}
              >
                ◈ VERIFIED
              </span>
            </div>

            <p
              style={{
                margin: "4px 0 0 0",
                fontSize: "13px",
                color: "#A5A5B2",
                fontWeight: "500"
              }}
            >
              Bhubaneswar · 3km away
            </p>
          </div>
        </div>

        {/* Card Details Body */}
        <div style={{ padding: "20px" }}>
          {/* ABOUT ME */}
          <div style={{ marginBottom: "20px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "600",
                color: "#A1A1AA",
                letterSpacing: "0.05em",
                display: "block",
                marginBottom: "6px"
              }}
            >
              ABOUT ME
            </span>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                color: "#FFFFFF",
                lineHeight: "20px",
                fontStyle: "italic"
              }}
            >
              "Exploring brutalist architecture & mid-century design."
            </p>
          </div>

          {/* LOOKING FOR */}
          <div style={{ marginBottom: "20px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "600",
                color: "#A1A1AA",
                letterSpacing: "0.05em",
                display: "block",
                marginBottom: "8px"
              }}
            >
              LOOKING FOR
            </span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <div
                style={{
                  padding: "6px 14px",
                  borderRadius: "15px",
                  backgroundColor: "#16161E",
                  border: "1.5px solid #10B981",
                  color: "#FFFFFF",
                  fontSize: "12px",
                  fontWeight: "500"
                }}
              >
                ✓ Long-term
              </div>
              <div
                style={{
                  padding: "6px 14px",
                  borderRadius: "15px",
                  backgroundColor: "#16161E",
                  border: "1.5px solid #10B981",
                  color: "#FFFFFF",
                  fontSize: "12px",
                  fontWeight: "500"
                }}
              >
                ✓ Friends
              </div>
            </div>
          </div>

          {/* INTERESTS */}
          <div>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "600",
                color: "#A1A1AA",
                letterSpacing: "0.05em",
                display: "block",
                marginBottom: "8px"
              }}
            >
              INTERESTS
            </span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {["Architecture", "UI/UX", "Photography"].map((interest) => (
                <div
                  key={interest}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "14px",
                    backgroundColor: "#272732",
                    color: "#FFFFFF",
                    fontSize: "12px",
                    fontWeight: "500"
                  }}
                >
                  {interest}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons (Figma #178:4) */}
      <div
        style={{
          width: "100%",
          maxWidth: "360px",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: "48px",
          marginTop: "20px"
        }}
      >
        {/* Pass / Dislike Button */}
        <button
          onClick={() => handleAction("left")}
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            backgroundColor: "#16161E",
            border: "2px solid #272732",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 6px 18px rgba(0,0,0,0.3)",
            transition: "all 0.2s ease"
          }}
        >
          <span
            style={{
              fontSize: "22px",
              fontWeight: "700",
              color: "#8E8E93",
              fontFamily: "Inter, sans-serif"
            }}
          >
            ✕
          </span>
        </button>

        {/* BUZZ / Like Button */}
        <button
          onClick={() => handleAction("right")}
          style={{
            width: "64px",
            height: "64px",
            borderRadius: "50%",
            backgroundColor: "#16161E",
            border: "2px solid #10B981",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            boxShadow: "0 6px 18px rgba(16, 185, 129, 0.2)",
            transition: "all 0.2s ease"
          }}
        >
          <span
            style={{
              fontSize: "13px",
              fontWeight: "800",
              letterSpacing: "0.08em",
              color: "#10B981",
              fontFamily: "Inter, sans-serif"
            }}
          >
            BUZZ
          </span>
        </button>
      </div>

      {/* Persistent Bottom Dock */}
      <BottomDock activeTab="deck" onSelectTab={onNavigate} />
    </div>
  );
}
