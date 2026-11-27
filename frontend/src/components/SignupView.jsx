import React, { useState } from "react";

export default function SignupView({ onSignupComplete }) {
  const [authMode, setAuthMode] = useState("phone"); // 'phone' | 'email'
  const [phone, setPhone] = useState("+91 98765 43210");
  const [email, setEmail] = useState("maya.arch@vaultdeck.com");
  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");

  const handleSendOtp = (e) => {
    e.preventDefault();
    setOtpStep(true);
  };

  const handleVerifyOtp = (e) => {
    e.preventDefault();
    onSignupComplete({
      name: "Maya",
      age: "23",
      phone: phone,
      email: email,
      isVerified: false
    });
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
        justifyContent: "space-between",
        padding: "48px 24px 32px 24px",
        position: "relative",
        boxSizing: "border-box"
      }}
    >
      <div>
        {/* Brand / Logo (Figma #2:57) */}
        <div style={{ textAlign: "center", marginTop: "40px", marginBottom: "8px" }}>
          <h1
            style={{
              margin: 0,
              fontSize: "64px",
              fontWeight: "900",
              letterSpacing: "0.06em",
              color: "#FFFFFF",
              fontFamily: "Inter, sans-serif"
            }}
          >
            101
          </h1>
          <p
            style={{
              margin: "12px 0 0 0",
              fontSize: "14px",
              color: "#8E8E93",
              fontFamily: "Inter, sans-serif",
              letterSpacing: "0.02em"
            }}
          >
            Simple , Private , Real
          </p>
        </div>

        {/* Auth Toggle (Phone / Email) */}
        <div
          style={{
            marginTop: "120px",
            width: "100%",
            height: "56px",
            backgroundColor: "#16161E",
            borderRadius: "16px",
            display: "flex",
            alignItems: "center",
            padding: "4px",
            boxSizing: "border-box"
          }}
        >
          <button
            type="button"
            onClick={() => setAuthMode("phone")}
            style={{
              flex: 1,
              height: "48px",
              borderRadius: "12px",
              border: "none",
              backgroundColor: authMode === "phone" ? "#272732" : "transparent",
              color: authMode === "phone" ? "#FFFFFF" : "#8E8E93",
              fontSize: "14px",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            Phone
          </button>
          <button
            type="button"
            onClick={() => setAuthMode("email")}
            style={{
              flex: 1,
              height: "48px",
              borderRadius: "12px",
              border: "none",
              backgroundColor: authMode === "email" ? "#272732" : "transparent",
              color: authMode === "email" ? "#FFFFFF" : "#8E8E93",
              fontSize: "14px",
              fontWeight: "600",
              cursor: "pointer",
              transition: "all 0.2s"
            }}
          >
            Email
          </button>
        </div>

        {/* Input & Action Form */}
        <form
          onSubmit={otpStep ? handleVerifyOtp : handleSendOtp}
          style={{ marginTop: "16px", display: "flex", flexDirection: "column", gap: "16px" }}
        >
          {!otpStep ? (
            <div
              style={{
                width: "100%",
                height: "56px",
                backgroundColor: "#16161E",
                borderRadius: "16px",
                display: "flex",
                alignItems: "center",
                padding: "0 18px",
                boxSizing: "border-box"
              }}
            >
              {authMode === "phone" ? (
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 Mobile number"
                  style={{
                    width: "100%",
                    background: "none",
                    border: "none",
                    outline: "none",
                    color: "#FFFFFF",
                    fontSize: "15px",
                    fontWeight: "500"
                  }}
                />
              ) : (
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  style={{
                    width: "100%",
                    background: "none",
                    border: "none",
                    outline: "none",
                    color: "#FFFFFF",
                    fontSize: "15px",
                    fontWeight: "500"
                  }}
                />
              )}
            </div>
          ) : (
            <div
              style={{
                width: "100%",
                height: "56px",
                backgroundColor: "#16161E",
                borderRadius: "16px",
                display: "flex",
                alignItems: "center",
                padding: "0 18px",
                boxSizing: "border-box"
              }}
            >
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter 6-digit OTP (e.g. 101101)"
                maxLength={6}
                autoFocus
                style={{
                  width: "100%",
                  background: "none",
                  border: "none",
                  outline: "none",
                  color: "#FFFFFF",
                  fontSize: "16px",
                  fontWeight: "600",
                  letterSpacing: "0.2em",
                  textAlign: "center"
                }}
              />
            </div>
          )}

          {/* Submit CTA */}
          <button
            type="submit"
            style={{
              width: "100%",
              height: "56px",
              backgroundColor: "#FFFFFF",
              color: "#000000",
              borderRadius: "16px",
              border: "none",
              fontSize: "16px",
              fontWeight: "700",
              cursor: "pointer",
              transition: "transform 0.15s ease",
              boxShadow: "0 4px 18px rgba(255, 255, 255, 0.15)"
            }}
          >
            {otpStep ? "Verify & Proceed" : "Send OTP"}
          </button>
        </form>
      </div>

      {/* Footer Branding (Figma #241:2) */}
      <div style={{ textAlign: "center", marginTop: "40px" }}>
        <p
          style={{
            margin: 0,
            fontSize: "12px",
            color: "rgba(136, 238, 136, 0.91)",
            lineHeight: "18px",
            fontFamily: "Inter, sans-serif"
          }}
        >
          A Madhusudan <br /> production
        </p>
      </div>
    </div>
  );
}
