# Vault Deck — Biometric Face Verification System ❖

A high-security, cyberpunk stealth-luxury face verification & anti-spoofing engine designed for modern dating platforms. Powered by **[`facenox/face-antispoof-onnx`](https://github.com/facenox/face-antispoof-onnx)**, it matches the app's dark obsidian and neon emerald aesthetic, seamlessly integrating right after user signup.

---

## 📸 UI/UX Design System Alignment

Directly matched to the platform's visual references:
- **Color Palette:** Matte Obsidian (`#0B0E14`), Dark Glass Surface (`#141722`), Neon Emerald (`#00F5A0`), Royal Purple (`#6366F1`), and Danger Red (`#FF4757`).
- **Signature Badges:** 
  - `❖ VERIFIED MEMBER` (Emerald diamond badge awarded upon passing liveness)
  - `🔒 E2EE ACTIVE` (End-to-End Encrypted status pill)
  - `● Live in Deck` (Online status indicator)
- **Scanning HUD:** Holographic biometric oval reticle, animated sweeping laser scanline, corner bracket targeting, live logit meters, and synthesized Web Audio feedback.

---

## 🧠 Anti-Spoofing AI Architecture

1. **Liveness Classifier:**
   - **Model:** `MiniFASNetV2-SE` (derived from Minivision Silent-Face-Anti-Spoofing).
   - **Quantized Size:** **~600 KB** (ultra-lightweight, edge-device ready).
   - **Input:** `128×128 RGB` face crop normalized to `[0, 1]` with `BORDER_REFLECT_101` padding and `1.5×` bounding box context expansion.
   - **Output:** 2 Logits `[Real_Logit, Spoof_Logit]`.
   - **Decision Rule:** `Logit_Diff = Real_Logit - Spoof_Logit >= Threshold (0.0)`.
   - **Accuracy:** ~98.20% with ROC-AUC 0.9984.

2. **Face Detection:**
   - **Model:** `detector_quantized.onnx` (`YuNet` / `cv2.FaceDetectorYN`, ~122 KB).
   - **Confidence Score:** Evaluates face bounding box, scale, and center alignment.

3. **Presentation Attack Detection (PAD):**
   - 📱 **Screen Displays & Phone Replays:** Detects Moiré patterns and pixel grid refresh glare.
   - 📄 **Printed Paper Attacks:** Detects paper texture specularity and flat 2D depth.
   - 🎭 **Silicone / 3D Masks:** Validates volumetric face curvature and optical skin reflections.

---

## 🚀 Project Structure

```text
datting app/
├── backend/
│   ├── core/
│   │   ├── antispoof.py            # ONNX MiniFASNet inference & preprocessing pipeline
│   │   └── liveness_challenges.py  # Active liveness state machine (blink, nod, smile)
│   ├── models/
│   │   ├── best_model_quantized.onnx   # 600 KB MiniFASNetV2-SE model
│   │   ├── detector_quantized.onnx     # 122 KB YuNet face detector
│   │   └── detector.onnx               # 232 KB FP32 detector backup
│   └── main.py                     # FastAPI REST API & static server
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── BiometricVerification.jsx  # Live camera scanning & spoof diagnostics
│   │   │   ├── ProfileView.jsx            # 03_Profile replica with ❖ VERIFIED MEMBER
│   │   │   ├── ChatView.jsx               # chat section 3 replica with 🔒 E2EE ACTIVE
│   │   │   ├── SignupView.jsx             # Post-signup entry point
│   │   │   └── ForensicsModal.jsx         # Technical ONNX engine specs modal
│   │   ├── utils/
│   │   │   └── audio.js                   # Web Audio API biometric chimes & alerts
│   │   ├── App.jsx                        # Unified view switcher & state coordinator
│   │   └── index.css                      # Styling, laser scanline & pulse animations
│   └── dist/                              # Prebuilt production assets
└── README.md
```

---

## ⚡ How to Run

### 1. Launch the Unified Server (Backend API + Frontend)
```bash
python -m backend.main
```
Open **[http://localhost:8000](http://localhost:8000)** in your browser.

### 2. Frontend Development Server (Optional)
If modifying React source files with instant HMR:
```bash
cd frontend
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)**.

---

## 🔄 User Verification Flow (After Signup)

1. **Signup Onboarding (`SignupView`):** User inputs their profile details. Clicking *"Continue to Verification"* transitions directly to the biometric shield.
2. **Biometric Challenge (`BiometricVerification`):**
   - Camera initiates with biometric oval overlay and laser scanline.
   - Real-time video frames are sent to `/api/verify`.
   - MiniFASNet computes real vs. spoof logits in real-time.
   - Includes interactive **Attack Simulator Presets** (Live Human vs. Screen Replay vs. Paper Print) for instant evaluation without physical spoof props.
3. **Verification Success (`❖ VERIFIED MEMBER`):**
   - Triggers biometric chime and confetti particle celebration.
   - Generates unique cryptographic Vault token (`VMF_...`).
   - Unlocks the `❖ VERIFIED MEMBER` badge.
4. **Member Profile (`ProfileView`):**
   - Maya's profile displays the verified badge, Public Deck Card, sliders, and Vault Security status.
5. **Encrypted Chat (`ChatView`):**
   - Displays encrypted messages, voice memo waveforms, and `🔒 E2EE ACTIVE` status.

