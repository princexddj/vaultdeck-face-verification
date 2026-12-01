import React, { useEffect, useState } from "react";
import SignupView from "./components/SignupView";
import BiometricVerification from "./components/BiometricVerification";
import DeckView from "./components/DeckView";
import VaultView from "./components/VaultView";
import ChatView from "./components/ChatView";
import ProfileView from "./components/ProfileView";
import {
  getCachedLocation,
  getDefaultFallbackLocation,
  refreshLocationOnOpenOrMovement,
} from "./services/locationService";

export default function App() {
  // Primary flow starts directly on Figma Face Verification: 'verification'
  const [activeTab, setActiveTab] = useState("verification");
  const [activeChatUser, setActiveChatUser] = useState("Alex Johnson");

  // Hydrate last known truncated coordinates synchronously so distances render immediately on launch
  const [userLocation, setUserLocation] = useState(
    () => getCachedLocation() || getDefaultFallbackLocation()
  );

  const [user, setUser] = useState({
    id: "user_maya",
    name: "Maya",
    age: "23",
    city: "Bhubaneswar",
    bio: "Exploring brutalist architecture & mid-century design.",
    isVerified: true,
    maxDistanceKm: 25,
    incognito: false,
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80"
  });

  // Capture coarse location once on app open and on foreground resume (>1 km movement only)
  useEffect(() => {
    let active = true;
    let lastCheckMs = 0;

    const runLocationRefresh = async () => {
      const now = Date.now();
      if (now - lastCheckMs < 30000) return;
      lastCheckMs = now;

      const { location } = await refreshLocationOnOpenOrMovement({
        userId: user.id,
        thresholdKm: 1.0,
        syncServer: true,
      });

      if (active && location) {
        setUserLocation(location);
      }
    };

    runLocationRefresh();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        runLocationRefresh();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user.id]);

  const handleSignupComplete = (newUser) => {
    setUser((prev) => ({ ...prev, ...newUser, isVerified: false }));
    setActiveTab("verification");
  };

  const handleVerificationComplete = (data) => {
    if (data?.isVerified) {
      setUser((prev) => ({ ...prev, isVerified: true }));
    }
    setActiveTab("deck");
  };

  const handleOpenChat = (userName) => {
    setActiveChatUser(userName || "Alex Johnson");
    setActiveTab("chat");
  };

  const handleUpdatePreferences = (updates) => {
    setUser((prev) => ({ ...prev, ...updates }));
    const payload = {};
    if (updates.maxDistanceKm !== undefined) {
      payload.max_distance_km = updates.maxDistanceKm;
    }
    if (updates.incognito !== undefined) {
      payload.incognito = updates.incognito;
    }
    if (Object.keys(payload).length > 0) {
      fetch(`/api/users/${encodeURIComponent(user.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100vw",
        backgroundColor: "#0D0D11",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "flex-start",
        boxSizing: "border-box",
        overflowX: "hidden"
      }}
    >
      {/* Exact Figma Mobile Frame (412px width) */}
      <div
        style={{
          width: "100%",
          maxWidth: "412px",
          minHeight: "100vh",
          backgroundColor: "#0D0D11",
          display: "flex",
          flexDirection: "column",
          position: "relative"
        }}
      >
        {activeTab === "verification" && (
          <BiometricVerification
            user={user}
            onVerificationComplete={handleVerificationComplete}
          />
        )}

        {activeTab === "deck" && (
          <DeckView
            user={user}
            userLocation={userLocation}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "vault" && (
          <VaultView onNavigate={setActiveTab} onOpenChat={handleOpenChat} />
        )}

        {activeTab === "chat" && (
          <ChatView
            chatUser={activeChatUser}
            onBackToProfile={() => setActiveTab("vault")}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "profile" && (
          <ProfileView
            user={user}
            onUpdatePreferences={handleUpdatePreferences}
            onNavigateToVerification={() => setActiveTab("verification")}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === "signup" && (
          <SignupView onSignupComplete={handleSignupComplete} />
        )}
      </div>
    </div>
  );
}
