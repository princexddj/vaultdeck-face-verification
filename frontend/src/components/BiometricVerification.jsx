import React, { useState, useEffect, useRef } from "react";
import confetti from "canvas-confetti";
import {
  playBiometricScanChirp,
  playVerificationSuccessChime,
  playSpoofWarningAlert
} from "../utils/audio";
import { ClientFaceTracker } from "../utils/faceTracker";

export default function BiometricVerification({
  user,
  onVerificationComplete,
  initialScreen = "intro"
}) {
  // 4 Figma screens: 'intro' (01) | 'center_face' (02, Step 1 \ 2) | 'video_selfie' (03, Step 2 \ 2) | 'submitted' (04)
  const [screen, setScreen] = useState(initialScreen);

  // Challenges inside Step 2 (Video selfie):
  // 1. Turn head in first direction (e.g. Left)
  // 2. Return to Center and blink 3 times
  // 3. Turn head in opposite direction (e.g. Right)
  const [challenges, setChallenges] = useState([
    {
      id: "left",
      target: "LEFT",
      instruction: "Look to your left, then return to the center."
    },
    {
      id: "center",
      target: "CENTER",
      instruction: "Look center and blink your eyes 3 times."
    },
    {
      id: "right",
      target: "RIGHT",
      instruction: "Look to your right, then return to the center."
    }
  ]);

  const [activeChallengeIdx, setActiveChallengeIdx] = useState(0);
  const [blinksCount, setBlinksCount] = useState(0);
  const [faceDetected, setFaceDetected] = useState(false);
  const [lightingInfo, setLightingInfo] = useState({
    isWellLit: true,
    status: "WELL_LIT",
    message: "Good lighting  ·  Face detected"
  });
  const [threatDetected, setThreatDetected] = useState(false);
  const [holdCountdown, setHoldCountdown] = useState(null);

  const videoRef = useRef(null);
  const captureCanvasRef = useRef(null);
  const trackerRef = useRef(new ClientFaceTracker());
  const animFrameIdRef = useRef(null);
  const isAdvancingRef = useRef(false);
  const turnHoldCounterRef = useRef(0);
  const centerHoldCounterRef = useRef(0);
  const threatCounterRef = useRef(0);
  const sessionIdRef = useRef(`sess_${Date.now()}`);
  const activeChallengeIdxRef = useRef(0);
  const blinksCountRef = useRef(0);
  const isWellLitRef = useRef(true);
  const screenRef = useRef(screen);
  const latestBackendRef = useRef(null);
  const motionObservedInChallengeRef = useRef(false);
  const challengeBaselineYawRef = useRef(null);
  const challengeBaselineSamplesRef = useRef(0);
  const holdStartTimeRef = useRef(null);
  const lastSpokenChallengeRef = useRef(null);

  const speakInstruction = (text) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.0;
        utter.pitch = 1.0;
        window.speechSynthesis.speak(utter);
      } catch (e) {
        console.warn("Speech synthesis unavailable:", e);
      }
    }
  };

  activeChallengeIdxRef.current = activeChallengeIdx;
  blinksCountRef.current = blinksCount;
  isWellLitRef.current = lightingInfo.isWellLit;
  screenRef.current = screen;

  // Randomize head turns direction (Left first vs Right first)
  const randomizeChallenges = () => {
    const isLeftFirst = Math.random() < 0.5;
    const newChallenges = isLeftFirst
      ? [
          {
            id: "left",
            target: "LEFT",
            instruction: "Look to your left, then return to the center."
          },
          {
            id: "center",
            target: "CENTER",
            instruction: "Look center and blink your eyes 3 times."
          },
          {
            id: "right",
            target: "RIGHT",
            instruction: "Look to your right, then return to the center."
          }
        ]
      : [
          {
            id: "right",
            target: "RIGHT",
            instruction: "Look to your right, then return to the center."
          },
          {
            id: "center",
            target: "CENTER",
            instruction: "Look center and blink your eyes 3 times."
          },
          {
            id: "left",
            target: "LEFT",
            instruction: "Look to your left, then return to the center."
          }
        ];
    setChallenges(newChallenges);
    return newChallenges;
  };

  const currentChallenge = challenges[activeChallengeIdx] || challenges[0];

  // Camera Management
  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: "user"
        },
        audio: false
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.warn("Camera access fallback:", err);
    }
  };

  const stopCamera = () => {
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current);
      animFrameIdRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    if (screen === "center_face" || screen === "video_selfie") {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [screen]);

  // Handle "Get started" from 01 · Verify your identity
  const handleStartVerification = async () => {
    const newChalls = randomizeChallenges();
    setActiveChallengeIdx(0);
    setBlinksCount(0);
    blinksCountRef.current = 0;
    activeChallengeIdxRef.current = 0;
    isAdvancingRef.current = false;
    turnHoldCounterRef.current = 0;
    centerHoldCounterRef.current = 0;
    threatCounterRef.current = 0;
    latestBackendRef.current = null;
    motionObservedInChallengeRef.current = false;
    challengeBaselineYawRef.current = null;
    challengeBaselineSamplesRef.current = 0;
    holdStartTimeRef.current = null;
    lastSpokenChallengeRef.current = null;
    setHoldCountdown(null);
    trackerRef.current.reset();
    setScreen("center_face");
    playBiometricScanChirp();

    try {
      const order = newChalls.map((c) => c.target);
      const res = await fetch("/api/session/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user?.name || "user_deck",
          challenge_order: order
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.session_id) sessionIdRef.current = data.session_id;
      }
    } catch (e) {
      console.warn("Backend session start error:", e);
    }
  };

  // Automatic Step Advancement in Step 2
  const advanceAutomatically = (fromIdx) => {
    if (isAdvancingRef.current) return;
    isAdvancingRef.current = true;
    turnHoldCounterRef.current = 0;
    motionObservedInChallengeRef.current = false;
    challengeBaselineYawRef.current = null;
    challengeBaselineSamplesRef.current = 0;
    holdStartTimeRef.current = null;
    lastSpokenChallengeRef.current = null;
    setHoldCountdown(null);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    playBiometricScanChirp();

    setTimeout(() => {
      turnHoldCounterRef.current = 0;
      motionObservedInChallengeRef.current = false;
      challengeBaselineYawRef.current = null;
      challengeBaselineSamplesRef.current = 0;
      holdStartTimeRef.current = null;
      lastSpokenChallengeRef.current = null;
      setHoldCountdown(null);

      if (fromIdx === 0) {
        setActiveChallengeIdx(1);
        activeChallengeIdxRef.current = 1;
        isAdvancingRef.current = false;
      } else if (fromIdx === 1) {
        setActiveChallengeIdx(2);
        activeChallengeIdxRef.current = 2;
        isAdvancingRef.current = false;
      } else if (fromIdx === 2) {
        stopCamera();
        setScreen("submitted");
        playVerificationSuccessChime();
        try {
          confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.6 },
            colors: ["#10B981", "#FFFFFF", "#272732"]
          });
        } catch (e) {}
      }
    }, 400);
  };

  // Tracking loop for Step 1 (Center Face) & Step 2 (Video Selfie)
  useEffect(() => {
    if (screen !== "center_face" && screen !== "video_selfie") return;

    let lastBackendCheck = 0;
    let isFetchingBackend = false;

    if (!captureCanvasRef.current && typeof document !== "undefined") {
      captureCanvasRef.current = document.createElement("canvas");
    }

    const frameLoop = () => {
      const video = videoRef.current;

      if (video && video.readyState >= 2 && !isAdvancingRef.current) {
        const result = trackerRef.current.processFrame(video);
        setFaceDetected(result.hasFace);

        // Update lighting info
        if (result.lightingStatus) {
          const isOk = result.isWellLit;
          setLightingInfo({
            isWellLit: isOk,
            status: result.lightingStatus,
            message: !result.hasFace
              ? "Center your face in the oval"
              : isOk
              ? "Good lighting  ·  Face detected"
              : "Lighting too dim · Move to brighter light"
          });
          isWellLitRef.current = isOk;
        }

        // STEP 1 \ 2: Automatic transition from "center_face" to "video_selfie"
        if (screenRef.current === "center_face") {
          if (result.hasFace && result.isWellLit) {
            centerHoldCounterRef.current += 1;
            // Face centered and lit for ~24 frames (~800ms) -> proceed to Step 2
            if (centerHoldCounterRef.current >= 24) {
              centerHoldCounterRef.current = 0;
              challengeBaselineYawRef.current = null;
              challengeBaselineSamplesRef.current = 0;
              turnHoldCounterRef.current = 0;
              setScreen("video_selfie");
              playBiometricScanChirp();
            }
          } else {
            centerHoldCounterRef.current = Math.max(0, centerHoldCounterRef.current - 1);
          }
        }

        // STEP 2 \ 2: ALL VERIFICATION CHALLENGES (Turn Left/Right & Blink 3x)
        if (screenRef.current === "video_selfie" && result.isWellLit && (result.hasFace || latestBackendRef.current?.pose?.has_landmarks)) {
          const curIdx = activeChallengeIdxRef.current;
          const curTarget = challenges[curIdx]?.target; // 'LEFT', 'CENTER', 'RIGHT'

          const backend = latestBackendRef.current;
          const backendPose = backend?.pose || {};
          const backendIsMoving = backend ? (backend.isMoving || backend.motionEnergy >= 1.8) : false;
          const isMovingNow = (result.isMoving && result.motionEnergy >= 1.0) || result.hasRecentMotion || backendIsMoving;
          if (isMovingNow || result.motionEnergy >= 1.0) {
            motionObservedInChallengeRef.current = true;
          }
          const motionVerified = motionObservedInChallengeRef.current || isMovingNow;

          // Adapt baseline neutral yaw while user is looking center
          if (result.isCenter && Math.abs(result.yaw) <= 2.8) {
            if (challengeBaselineYawRef.current === null) {
              challengeBaselineYawRef.current = result.yaw;
            } else {
              challengeBaselineYawRef.current = challengeBaselineYawRef.current * 0.85 + result.yaw * 0.15;
            }
          }
          const baseYaw = challengeBaselineYawRef.current !== null ? challengeBaselineYawRef.current : 0;
          const yawDelta = result.yaw - baseYaw;

          // Challenge: CENTER / BLINK 3 TIMES
          if (curTarget === "CENTER") {
            const isStraight =
              result.isCenter ||
              backendPose.is_looking_straight ||
              Math.abs(yawDelta) <= 2.8 ||
              Math.abs(result.yaw) <= 2.8 ||
              Math.abs(backendPose.yaw_deg || 0) <= 5.0;

            const blinkHit = result.blinkDetected || (backend?.blink && backend.blink.is_blinking);

            if (isStraight && blinkHit) {
              playBiometricScanChirp();
              setBlinksCount((prev) => {
                const next = prev + 1;
                blinksCountRef.current = next;
                if (next >= 3) {
                  advanceAutomatically(curIdx);
                }
                return Math.min(3, next);
              });
            }
          }

          // Challenge: HEAD TURN (LEFT or RIGHT)
          if (curTarget === "LEFT" || curTarget === "RIGHT") {
            const isLeft = curTarget === "LEFT";
            const isRight = curTarget === "RIGHT";

            // 1. Explicit Straight Face Protection:
            // When user looks center/straight (relative delta within [-2.2, +2.2] deg and isCenter),
            // strictly reset turn hold state. Sitting still will NEVER trigger turn detection!
            const isLookingCenter =
              (Math.abs(yawDelta) <= 2.2 && result.isCenter) ||
              (backendPose.is_looking_straight && Math.abs(backendPose.yaw_deg || 0) <= 3.6);

            // 2. Deliberate head turn detection (calibrated for effortless detection on both left and right):
            const clientTurn = isRight
              ? (yawDelta >= 3.0 || result.isTurnedRight || result.yaw >= 3.2)
              : (yawDelta <= -3.0 || result.isTurnedLeft || result.yaw <= -3.2);

            const backendTurn = isRight
              ? (backendPose.is_turned_right || (backendPose.yaw_deg >= 5.0 && backendPose.dist_ratio_right >= 1.18))
              : (backendPose.is_turned_left || (backendPose.yaw_deg <= -5.0 && backendPose.dist_ratio_left >= 1.18));

            const turnAngleMatch = (clientTurn || backendTurn) && !isLookingCenter;

            if (turnAngleMatch && motionVerified) {
              const nowMs = Date.now();
              if (holdStartTimeRef.current === null) {
                // First frame detecting the turned position!
                holdStartTimeRef.current = nowMs;
                setHoldCountdown(5);
                playBiometricScanChirp();

                // Speak voice instruction to the user: "Keep in that position for 5 seconds"
                if (lastSpokenChallengeRef.current !== curIdx) {
                  lastSpokenChallengeRef.current = curIdx;
                  speakInstruction("Keep in that position for 5 seconds");
                }
              } else {
                const elapsedSec = (nowMs - holdStartTimeRef.current) / 1000;
                const remainingSec = Math.max(1, Math.ceil(5.0 - elapsedSec));
                setHoldCountdown(remainingSec);

                // Successfully held position for full 5 seconds!
                if (elapsedSec >= 4.8) {
                  holdStartTimeRef.current = null;
                  setHoldCountdown(null);
                  advanceAutomatically(curIdx);
                }
              }
            } else if (isLookingCenter) {
              // User returned to center before completing 5s hold -> reset timer
              if (holdStartTimeRef.current !== null) {
                holdStartTimeRef.current = null;
                setHoldCountdown(null);
              }
            }
          }
        }

        // Background AI Anti-Spoof & Landmark Pose evaluation with facenox ONNX model every 200ms
        const now = Date.now();
        if (now - lastBackendCheck > 200 && !isFetchingBackend) {
          lastBackendCheck = now;
          isFetchingBackend = true;

          const capCanvas = captureCanvasRef.current || document.createElement("canvas");
          const capW = video.videoWidth || 640;
          const capH = video.videoHeight || 480;
          if (capCanvas.width !== capW || capCanvas.height !== capH) {
            capCanvas.width = capW;
            capCanvas.height = capH;
          }

          const capCtx = capCanvas.getContext("2d");
          capCtx.save();
          capCtx.scale(-1, 1);
          capCtx.drawImage(video, -capW, 0, capW, capH);
          capCtx.restore();

          const b64 = capCanvas.toDataURL("image/jpeg", 0.85);

          fetch("/api/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              image: b64,
              session_id: sessionIdRef.current,
              client_blinks: blinksCountRef.current,
              threshold: -0.5
            })
          })
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
              isFetchingBackend = false;
              if (!data) return;

              if (data.lighting) {
                setLightingInfo({
                  isWellLit: data.lighting.is_well_lit,
                  status: data.lighting.status,
                  message: data.lighting.message
                });
                isWellLitRef.current = data.lighting.is_well_lit;
              }

              if (data.pose || data.is_moving !== undefined) {
                latestBackendRef.current = {
                  pose: data.pose || {},
                  isMoving: Boolean(data.is_moving),
                  motionEnergy: Number(data.motion_energy || 0),
                  blink: data.blink || {},
                  session: data.session || {},
                  timestamp: Date.now()
                };
              }

              // Real-time synchronization with backend multi-step challenge engine
              if (data.session) {
                if (data.session.is_verified) {
                  stopCamera();
                  setScreen("submitted");
                  playVerificationSuccessChime();
                  try {
                    confetti({
                      particleCount: 120,
                      spread: 80,
                      origin: { y: 0.6 },
                      colors: ["#10B981", "#FFFFFF", "#272732"]
                    });
                  } catch (e) {}
                } else if (
                  data.session.step_passed &&
                  typeof data.session.current_step_index === "number" &&
                  data.session.current_step_index > activeChallengeIdxRef.current &&
                  !isAdvancingRef.current
                ) {
                  advanceAutomatically(activeChallengeIdxRef.current);
                }

                if (
                  data.session.blink_count !== undefined &&
                  data.session.blink_count > blinksCountRef.current
                ) {
                  setBlinksCount(data.session.blink_count);
                  blinksCountRef.current = data.session.blink_count;
                  playBiometricScanChirp();
                  if (data.session.blink_count >= 3 && activeChallengeIdxRef.current === 1) {
                    advanceAutomatically(1);
                  }
                }
              }

              if (data.is_well_lit && !data.is_real && data.threat_type && data.threat_type !== "NONE") {
                threatCounterRef.current += 1;
                if (threatCounterRef.current >= 3) {
                  setThreatDetected(true);
                  playSpoofWarningAlert();
                }
              } else {
                threatCounterRef.current = 0;
                setThreatDetected(false);
              }
            })
            .catch(() => {
              isFetchingBackend = false;
            });
        }
      }

      animFrameIdRef.current = requestAnimationFrame(frameLoop);
    };

    animFrameIdRef.current = requestAnimationFrame(frameLoop);

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
    };
  }, [screen]);

  // Top Progress Bar matching Figma EL-7d73affd: gap 6px, height 4px, radius 2px
  const renderProgress = () => {
    let p1 = true;
    let p2 = screen === "center_face" || screen === "video_selfie" || screen === "submitted";
    let p3 = screen === "submitted";

    return (
      <div
        style={{
          width: "100%",
          maxWidth: "360px",
          display: "flex",
          gap: "6px",
          margin: "10px auto 20px auto",
          boxSizing: "border-box"
        }}
      >
        <div
          style={{
            flex: 1,
            height: "4px",
            borderRadius: "2px",
            backgroundColor: p1 ? "#FFFFFF" : "#272732",
            transition: "background-color 0.3s"
          }}
        />
        <div
          style={{
            flex: 1,
            height: "4px",
            borderRadius: "2px",
            backgroundColor: p2 ? "#FFFFFF" : "#272732",
            transition: "background-color 0.3s"
          }}
        />
        <div
          style={{
            flex: 1,
            height: "4px",
            borderRadius: "2px",
            backgroundColor: p3 ? "#FFFFFF" : "#272732",
            transition: "background-color 0.3s"
          }}
        />
      </div>
    );
  };

  // Top Navigation Bar matching Figma EL-24db3fa0: height 44px
  const renderNav = () => (
    <div
      style={{
        width: "100%",
        maxWidth: "360px",
        height: "44px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        margin: "8px auto 0 auto",
        boxSizing: "border-box"
      }}
    >
      <button
        onClick={() => {
          stopCamera();
          if (screen === "video_selfie") setScreen("center_face");
          else if (screen === "center_face") setScreen("intro");
          else if (screen === "submitted") setScreen("video_selfie");
          else if (onVerificationComplete) onVerificationComplete({ cancelled: true });
        }}
        style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
      >
        <img src="/figma/back_icon.svg" alt="back" style={{ width: "44px", height: "44px" }} />
      </button>

      <span
        style={{
          fontSize: "16px",
          fontWeight: "600",
          color: "#FFFFFF",
          fontFamily: "Inter, sans-serif"
        }}
      >
        Verify identity
      </span>

      <button
        onClick={() => {
          stopCamera();
          if (onVerificationComplete) onVerificationComplete({ cancelled: true });
        }}
        style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
      >
        <img src="/figma/close_icon.svg" alt="close" style={{ width: "44px", height: "44px" }} />
      </button>
    </div>
  );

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
        position: "relative",
        boxSizing: "border-box"
      }}
    >
      {/* ---------------- SCREEN 1: 01 · Verify your identity (Figma #307:2) ---------------- */}
      {screen === "intro" && (
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "0 26px 32px 26px",
            boxSizing: "border-box"
          }}
        >
          {renderNav()}
          {renderProgress()}

          {/* Heading & Subtitle (Figma #307:18 & #307:19) */}
          <div style={{ width: "100%", maxWidth: "360px", textAlign: "left", marginTop: "10px", marginBottom: "14px" }}>
            <h1
              style={{
                margin: 0,
                fontSize: "28px",
                fontWeight: "700",
                lineHeight: "35px",
                fontFamily: "Inter, sans-serif",
                color: "#FFFFFF"
              }}
            >
              A real face.
              <br />A little more trust.
            </h1>
            <p
              style={{
                margin: "12px 0 0 0",
                fontSize: "14px",
                lineHeight: "20px",
                color: "#A5A5B2",
                fontFamily: "Inter, sans-serif"
              }}
            >
              Take a short video selfie to help us confirm you’re the person in your profile photos.
            </p>
          </div>

          {/* Scanner Tile (Figma #307:21: 144x152, borderRadius 28px) */}
          <div
            style={{
              width: "144px",
              height: "152px",
              backgroundColor: "#16161E",
              borderRadius: "28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              margin: "16px 0 24px 0",
              boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
              overflow: "hidden"
            }}
          >
            <img src="/figma/face_scan.svg" alt="Face scan" style={{ width: "88px", height: "88px" }} />
            {/* Animated emerald scan line (Figma #307:27) */}
            <div
              style={{
                position: "absolute",
                left: "16px",
                width: "112px",
                height: "2px",
                backgroundColor: "#10B981",
                borderRadius: "1px",
                boxShadow: "0 0 8px #10B981",
                animation: "scanSweep 2s ease-in-out infinite alternate"
              }}
            />
          </div>

          {/* Before you begin Box (Figma #307:28: width 360, padding 18px, gap 15px, borderRadius 24px) */}
          <div
            style={{
              width: "100%",
              maxWidth: "360px",
              backgroundColor: "#16161E",
              borderRadius: "24px",
              padding: "18px",
              display: "flex",
              flexDirection: "column",
              gap: "15px",
              boxSizing: "border-box",
              marginBottom: "28px"
            }}
          >
            {/* Step 01 */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#272732",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: "#FFFFFF",
                  flexShrink: 0
                }}
              >
                01
              </div>
              <div>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#A5A5B2", lineHeight: "19px" }}>
                  Find good lighting
                </div>
              </div>
            </div>

            {/* Step 02 */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#272732",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: "#FFFFFF",
                  flexShrink: 0,
                  marginTop: "2px"
                }}
              >
                02
              </div>
              <div>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#FFFFFF", lineHeight: "19px" }}>
                  Keep your face visible
                </div>
                <div style={{ fontSize: "12px", color: "#A5A5B2", marginTop: "2px" }}>
                  Remove sunglasses, hats and masks.
                </div>
              </div>
            </div>

            {/* Step 03 */}
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px" }}>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "50%",
                  backgroundColor: "#272732",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: "#FFFFFF",
                  flexShrink: 0,
                  marginTop: "2px"
                }}
              >
                03
              </div>
              <div>
                <div style={{ fontSize: "13px", fontWeight: "700", color: "#FFFFFF", lineHeight: "19px" }}>
                  Follow the movement
                </div>
                <div style={{ fontSize: "12px", color: "#A5A5B2", marginTop: "2px" }}>
                  Slowly turn your head when asked.
                </div>
              </div>
            </div>
          </div>

          {/* CTA: Get started (Figma #307:54: width 360, height 54, borderRadius 27px) */}
          <button
            onClick={handleStartVerification}
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "54px",
              borderRadius: "27px",
              backgroundColor: "#FFFFFF",
              color: "#0D0D11",
              border: "none",
              fontSize: "15px",
              fontWeight: "700",
              cursor: "pointer",
              fontFamily: "Inter, sans-serif",
              boxShadow: "0 4px 18px rgba(255, 255, 255, 0.2)"
            }}
          >
            Get started
          </button>
        </div>
      )}

      {/* ---------------- SCREEN 2: 02 · Center your face (Figma #307:57) ---------------- */}
      {screen === "center_face" && (
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "0 26px 32px 26px",
            boxSizing: "border-box"
          }}
        >
          {renderNav()}
          {renderProgress()}

          <div style={{ textAlign: "center", marginBottom: "16px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "700",
                color: "#A1A1AA",
                letterSpacing: "0.08em"
              }}
            >
              STEP 1 \ 2
            </span>
            <h2
              style={{
                margin: "4px 0",
                fontSize: "24px",
                fontWeight: "700",
                color: "#FFFFFF"
              }}
            >
              Center your face
            </h2>
            <p style={{ margin: 0, fontSize: "13px", color: "#A5A5B2" }}>
              Fit your face inside the oval and look ahead.
            </p>
          </div>

          {/* Camera Frame (Figma #307:76: 360x388, rounded 28px) */}
          <div
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "388px",
              backgroundColor: "#16161E",
              borderRadius: "28px",
              overflow: "hidden",
              position: "relative",
              boxShadow: "0 10px 30px rgba(0,0,0,0.5)"
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: "scaleX(-1)"
              }}
            />

            {/* Camera Dim Overlay with Transparent Oval (Figma #307:79) */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none"
              }}
            >
              <div
                style={{
                  width: "220px",
                  height: "280px",
                  borderRadius: "50%",
                  border: `3px solid ${faceDetected && lightingInfo.isWellLit ? "#10B981" : !lightingInfo.isWellLit ? "#FFB300" : "#FFFFFF"}`,
                  boxShadow:
                    faceDetected && lightingInfo.isWellLit
                      ? "0 0 20px rgba(16, 185, 129, 0.4)"
                      : !lightingInfo.isWellLit
                      ? "0 0 20px rgba(255, 179, 0, 0.4)"
                      : "0 0 0 9999px rgba(0, 0, 0, 0.4)",
                  transition: "all 0.3s ease"
                }}
              />
            </div>
          </div>

          {/* Alignment Feedback Pill (Figma #307:82: 360x44, rounded 18px) */}
          <div
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "44px",
              backgroundColor: "#16161E",
              borderRadius: "18px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginTop: "16px",
              border: `1px solid ${lightingInfo.isWellLit ? "#272732" : "rgba(255, 179, 0, 0.4)"}`
            }}
          >
            <span
              style={{
                fontSize: "12px",
                fontWeight: !lightingInfo.isWellLit ? "700" : "500",
                color: lightingInfo.isWellLit ? "#10B981" : "#FFB300",
                fontFamily: "Inter, sans-serif"
              }}
            >
              {!lightingInfo.isWellLit
                ? "⚠️ Lighting too dim · Move to brighter light"
                : lightingInfo.message}
            </span>
          </div>

          <p
            style={{
              marginTop: "14px",
              fontSize: "12px",
              color: !lightingInfo.isWellLit ? "#FFB300" : "#8E8E93",
              textAlign: "center",
              fontWeight: !lightingInfo.isWellLit ? "600" : "400"
            }}
          >
            {!lightingInfo.isWellLit
              ? "Face a light source or move to a well-lit area to proceed."
              : "Capture starts automatically when you’re ready."}
          </p>
        </div>
      )}

      {/* ---------------- SCREEN 3: 03 · Video selfie (Figma #312:165, STEP 2 \ 2) ---------------- */}
      {screen === "video_selfie" && (
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "0 26px 32px 26px",
            boxSizing: "border-box"
          }}
        >
          {renderNav()}
          {renderProgress()}

          <div style={{ textAlign: "center", marginBottom: "16px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "700",
                color: "#A1A1AA",
                letterSpacing: "0.08em"
              }}
            >
              STEP 2 \ 2
            </span>
            <h2
              style={{
                margin: "4px 0",
                fontSize: "24px",
                fontWeight: "700",
                color: "#FFFFFF"
              }}
            >
              {holdCountdown !== null ? `Keep position (${holdCountdown}s)` : "Slowly turn your head"}
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: "13px",
                color: !lightingInfo.isWellLit
                  ? "#FFB300"
                  : holdCountdown !== null
                  ? "#10B981"
                  : "#A5A5B2",
                fontWeight: !lightingInfo.isWellLit || holdCountdown !== null ? "700" : "400"
              }}
            >
              {!lightingInfo.isWellLit
                ? "⚠️ Lighting too dim · Move to brighter light"
                : holdCountdown !== null
                ? `Keep in that position for ${holdCountdown} sec...`
                : currentChallenge.instruction}
            </p>
          </div>

          {/* Camera Frame (Figma #312:184: 360x388, rounded 28px) */}
          <div
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "388px",
              backgroundColor: "#16161E",
              borderRadius: "28px",
              overflow: "hidden",
              position: "relative",
              boxShadow: "0 10px 30px rgba(0,0,0,0.5)"
            }}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                transform: "scaleX(-1)"
              }}
            />

            {/* Face Tracking Oval Guide (Figma #312:187: stroke #10B981 3px) */}
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none"
              }}
            >
              <div
                style={{
                  width: "220px",
                  height: "280px",
                  borderRadius: "50%",
                  border: `3px solid ${!lightingInfo.isWellLit ? "#FFB300" : "#10B981"}`,
                  boxShadow: !lightingInfo.isWellLit
                    ? "0 0 20px rgba(255, 179, 0, 0.4)"
                    : holdCountdown !== null
                    ? "0 0 30px rgba(16, 185, 129, 0.8), inset 0 0 15px rgba(16, 185, 129, 0.3)"
                    : "0 0 20px rgba(16, 185, 129, 0.4)",
                  position: "relative",
                  transition: "all 0.3s ease"
                }}
              >
                {/* Direction Guidance SVG Arrow (Figma #312:188: 68x32) */}
                {currentChallenge.target === "LEFT" && (
                  <div
                    style={{
                      position: "absolute",
                      top: "20px",
                      left: "-25px"
                    }}
                  >
                    <img
                      src="/figma/turn_left_guidance.svg"
                      alt="turn left"
                      style={{ width: "68px", height: "32px" }}
                    />
                  </div>
                )}

                {currentChallenge.target === "RIGHT" && (
                  <div
                    style={{
                      position: "absolute",
                      top: "20px",
                      right: "-25px",
                      transform: "scaleX(-1)"
                    }}
                  >
                    <img
                      src="/figma/turn_left_guidance.svg"
                      alt="turn right"
                      style={{ width: "68px", height: "32px" }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Movement Directions Pills Container (Figma #312:190: 360x52, rounded 20px, gap 12px) */}
          <div
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "52px",
              backgroundColor: "#16161E",
              borderRadius: "20px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
              padding: "0 12px",
              marginTop: "16px",
              boxSizing: "border-box"
            }}
          >
            {/* Look left pill */}
            {(() => {
              const leftIdx = challenges.findIndex((c) => c.target === "LEFT");
              const isDone = leftIdx !== -1 && leftIdx < activeChallengeIdx;
              const isActive = currentChallenge.target === "LEFT";
              return (
                <div
                  style={{
                    flex: 1,
                    height: "36px",
                    borderRadius: "15px",
                    backgroundColor: isActive ? "#272732" : "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: isDone ? "#10B981" : isActive ? "#FFFFFF" : "#A5A5B2",
                    fontSize: "11px",
                    fontWeight: isActive || isDone ? "700" : "500",
                    transition: "all 0.2s"
                  }}
                >
                  {isDone
                    ? "✓ Look left"
                    : isActive && holdCountdown !== null
                    ? `Hold (${holdCountdown}s)`
                    : "Look left"}
                </div>
              );
            })()}

            {/* Center pill */}
            {(() => {
              const centerIdx = challenges.findIndex((c) => c.target === "CENTER");
              const isDone = centerIdx !== -1 && centerIdx < activeChallengeIdx;
              const isActive = currentChallenge.target === "CENTER";
              return (
                <div
                  style={{
                    flex: 1,
                    height: "36px",
                    borderRadius: "15px",
                    backgroundColor: isActive ? "#272732" : "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: isDone ? "#10B981" : isActive ? "#FFFFFF" : "#A5A5B2",
                    fontSize: "11px",
                    fontWeight: isActive || isDone ? "700" : "500",
                    transition: "all 0.2s"
                  }}
                >
                  {isDone ? "✓ Center (3/3)" : `Center ${isActive ? `(${blinksCount}/3)` : ""}`}
                </div>
              );
            })()}

            {/* Look right pill */}
            {(() => {
              const rightIdx = challenges.findIndex((c) => c.target === "RIGHT");
              const isDone = rightIdx !== -1 && rightIdx < activeChallengeIdx;
              const isActive = currentChallenge.target === "RIGHT";
              return (
                <div
                  style={{
                    flex: 1,
                    height: "36px",
                    borderRadius: "15px",
                    backgroundColor: isActive ? "#272732" : "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: isDone ? "#10B981" : isActive ? "#FFFFFF" : "#A5A5B2",
                    fontSize: "11px",
                    fontWeight: isActive || isDone ? "700" : "500",
                    transition: "all 0.2s"
                  }}
                >
                  {isDone
                    ? "✓ Look right"
                    : isActive && holdCountdown !== null
                    ? `Hold (${holdCountdown}s)`
                    : "Look right"}
                </div>
              );
            })()}
          </div>

          <p
            style={{
              marginTop: "14px",
              fontSize: "12px",
              color: !lightingInfo.isWellLit
                ? "#FFB300"
                : holdCountdown !== null
                ? "#10B981"
                : "#8E8E93",
              textAlign: "center",
              fontWeight: !lightingInfo.isWellLit || holdCountdown !== null ? "600" : "400"
            }}
          >
            {!lightingInfo.isWellLit
              ? "⚠️ Lighting too dim. Please face a light source to continue."
              : holdCountdown !== null
              ? `✓ Position detected! Keep in that position for ${holdCountdown} sec...`
              : "Keep your phone still while you move."}
          </p>
        </div>
      )}

      {/* ---------------- SCREEN 4: 04 · Selfie submitted (Figma #307:130) ---------------- */}
      {screen === "submitted" && (
        <div
          style={{
            width: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "0 26px 32px 26px",
            boxSizing: "border-box"
          }}
        >
          {renderNav()}
          {renderProgress()}

          {/* Submission Success Graphic (Figma #307:146: 360x154) */}
          <div style={{ margin: "20px 0 16px 0" }}>
            <img
              src="/figma/submission_success.svg"
              alt="Success"
              style={{ width: "320px", height: "140px", objectFit: "contain" }}
            />
          </div>

          {/* Heading & Subtitle (Figma #307:151 & #307:152) */}
          <div style={{ textAlign: "center", marginBottom: "24px" }}>
            <h2
              style={{
                margin: "0 0 8px 0",
                fontSize: "24px",
                fontWeight: "700",
                color: "#FFFFFF",
                fontFamily: "Inter, sans-serif"
              }}
            >
              Video selfie received
            </h2>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                lineHeight: "20px",
                color: "#A5A5B2",
                fontFamily: "Inter, sans-serif"
              }}
            >
              Thanks for helping keep this space real.
              <br />
              Your selfie is now ready for review.
            </p>
          </div>

          {/* Verification Status Card (Figma #307:153: 360x155, rounded 24px, padding 20px) */}
          <div
            style={{
              width: "100%",
              maxWidth: "360px",
              backgroundColor: "#16161E",
              borderRadius: "24px",
              padding: "20px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxSizing: "border-box",
              marginBottom: "32px",
              border: "1px solid #272732"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  width: "7px",
                  height: "7px",
                  borderRadius: "50%",
                  backgroundColor: "#10B981",
                  boxShadow: "0 0 6px #10B981"
                }}
              />
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: "700",
                  letterSpacing: "0.08em",
                  color: "#FFFFFF"
                }}
              >
                IN REVIEW
              </span>
            </div>

            <div style={{ fontSize: "14px", fontWeight: "700", color: "#FFFFFF" }}>
              What happens next?
            </div>

            <div style={{ fontSize: "12px", lineHeight: "17px", color: "#A5A5B2" }}>
              We’ll notify you when the review is complete.
              <br />
              You can keep using the app in the meantime.
            </div>
          </div>

          {/* CTA: Done Button (Figma #307:161: 360x54, rounded 27px, text #0D0D11) */}
          <button
            onClick={() => {
              if (onVerificationComplete) {
                onVerificationComplete({ isVerified: true });
              }
            }}
            style={{
              width: "100%",
              maxWidth: "360px",
              height: "54px",
              borderRadius: "27px",
              backgroundColor: "#FFFFFF",
              color: "#0D0D11",
              border: "none",
              fontSize: "15px",
              fontWeight: "700",
              cursor: "pointer",
              fontFamily: "Inter, sans-serif",
              boxShadow: "0 4px 18px rgba(255, 255, 255, 0.2)"
            }}
          >
            Done
          </button>
        </div>
      )}

      {/* Animation keyframes */}
      <style>{`
        @keyframes scanSweep {
          0% { top: 20px; }
          100% { top: 120px; }
        }
      `}</style>
    </div>
  );
}
