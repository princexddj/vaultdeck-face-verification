import React, { useState } from "react";
import SignupView from "./components/SignupView";
import BiometricVerification from "./components/BiometricVerification";
import DeckView from "./components/DeckView";
import VaultView from "./components/VaultView";
import ChatView from "./components/ChatView";
import ProfileView from "./components/ProfileView";

export default function App() {
  // Primary flow starts directly on Figma Face Verification: 'verification'
  const [activeTab, setActiveTab] = useState("verification");
  const [activeChatUser, setActiveChatUser] = useState("Alex Johnson");
  const [user, setUser] = useState({
    name: "Maya",
    age: "23",
    location: "Bhubaneswar · 3km away",
    bio: "Exploring brutalist architecture & mid-century design.",
    isVerified: true,
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80"
  });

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
          <DeckView user={user} onNavigate={setActiveTab} />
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
