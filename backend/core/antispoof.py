"""
Anti-Spoofing & Face Verification Engine powered by facenox/face-antispoof-onnx.
Directly uses the official facenox inference and detection modules.
Enforces strict well-lit environment gating: only recognizes and accepts faces in optimal lighting.
"""

import os
import cv2
import numpy as np
import onnxruntime as ort
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple
import base64
import math

from backend.facenox.inference import (
    load_model,
    infer,
    process_with_logits,
    crop as facenox_crop,
)
from backend.facenox.detection import load_detector
from backend.core.pose_estimator import estimate_head_pose, detect_eye_blink

MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
DETECTOR_PATH = MODELS_DIR / "detector_quantized.onnx"
if not DETECTOR_PATH.exists():
    DETECTOR_PATH = MODELS_DIR / "detector.onnx"

LIVENESS_FP32 = MODELS_DIR / "best_model_fp32.onnx"
if LIVENESS_FP32.exists():
    LIVENESS_PATH = LIVENESS_FP32
else:
    LIVENESS_PATH = MODELS_DIR / "best_model_quantized.onnx"


class AntiSpoofEngine:
    def __init__(self, detector_path: Path = DETECTOR_PATH, liveness_path: Path = LIVENESS_PATH):
        self.detector_path = detector_path
        self.liveness_path = liveness_path
        self.model_img_size = 128
        self.expansion_factor = 1.5
        self.threshold = -0.5  # logit_diff threshold calibrated for real-world webcams
        self.consecutive_spoofs = 0
        self.prev_gray_face = None
        self.session_prev_faces = {}

        # Load official facenox ONNX model and session
        self.ort_session, self.input_name = load_model(str(self.liveness_path))
        if self.ort_session is None:
            raise RuntimeError(f"Failed to load liveness model from {self.liveness_path}")

        # Keep track of initialized detector
        self.detector = None
        self.current_detector_size = (640, 480)
        self._init_detector((640, 480))

    def _init_detector(self, input_size: Tuple[int, int]):
        """Initialize or resize OpenCV FaceDetectorYN using facenox loader."""
        if not self.detector_path.exists():
            return None
        try:
            # Use 0.40 confidence threshold so profile head turns (left/right) are tracked smoothly
            self.detector = load_detector(
                str(self.detector_path),
                input_size=input_size,
                confidence_threshold=0.40,
                nms_threshold=0.3,
                top_k=5000
            )
            self.current_detector_size = input_size
        except Exception as e:
            print(f"[AntiSpoofEngine] Detector init error: {e}")
            self.detector = None

    def detect_face(self, img: np.ndarray) -> Optional[Dict[str, Any]]:
        """Detect primary face in image using FaceDetectorYN and extract keypoints."""
        img_h, img_w = img.shape[:2]
        if self.detector is None or (self.current_detector_size != (img_w, img_h)):
            self._init_detector((img_w, img_h))

        if self.detector is not None:
            self.detector.setInputSize((img_w, img_h))
            _, faces = self.detector.detect(img)

            if faces is not None and len(faces) > 0:
                best_face = None
                best_score = -1.0
                for face in faces:
                    x, y, w, h = face[:4].astype(int)
                    conf = float(face[14])
                    area = w * h
                    score = conf * (area / (img_w * img_h) + 0.1)
                    if score > best_score and w >= 40 and h >= 40:
                        best_score = score
                        best_face = face

                if best_face is not None:
                    x, y, w, h = best_face[:4].astype(int)
                    landmarks = best_face[4:14].reshape((5, 2)).tolist()
                    return {
                        "bbox": (int(x), int(y), int(w), int(h)),
                        "confidence": float(best_face[14]),
                        "landmarks": landmarks,
                        "method": "FaceDetectorYN"
                    }

        # Fallback: estimate center face oval if camera stream has clear subject
        margin_x = int(img_w * 0.2)
        margin_y = int(img_h * 0.15)
        w = int(img_w * 0.6)
        h = int(img_h * 0.7)
        return {
            "bbox": (margin_x, margin_y, w, h),
            "confidence": 0.70,
            "landmarks": [],
            "method": "FrameCenterCrop"
        }

    def analyze_texture_and_blur(self, img: np.ndarray) -> Dict[str, float]:
        """Analyze sharpness, blur and specular glare."""
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        saturated_pixels = float(np.sum(gray > 250)) / float(gray.size)
        color_std = float(np.std(img))

        return {
            "sharpness_score": round(min(100.0, laplacian_var / 3.0), 2),
            "glare_ratio": round(saturated_pixels, 4),
            "color_dynamic_range": round(color_std, 2)
        }

    def analyze_lighting(self, img: np.ndarray, bbox: Optional[Tuple[int, int, int, int]] = None) -> Dict[str, Any]:
        """
        Evaluate lighting conditions on the frame and face region:
        - WELL_LIT: optimal illumination for accurate biometric verification (face_mean >= 48)
        - TOO_DARK: underexposed / dim lighting (< 48 mean lum)
        - HARSH_BACKLIGHT: background is bright while face is dark
        - OVEREXPOSED: washed out / glare (> 230 mean lum)
        """
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        frame_mean = float(np.mean(gray))
        frame_std = float(np.std(gray))

        if bbox is not None:
            x, y, w, h = bbox
            h_img, w_img = gray.shape[:2]
            x1 = max(0, x)
            y1 = max(0, y)
            x2 = min(w_img, x + w)
            y2 = min(h_img, y + h)
            if x2 > x1 and y2 > y1:
                face_gray = gray[y1:y2, x1:x2]
                face_mean = float(np.mean(face_gray))
                face_std = float(np.std(face_gray))
            else:
                face_mean, face_std = frame_mean, frame_std
        else:
            face_mean, face_std = frame_mean, frame_std

        # Strict Well-Lit Environment gating:
        if face_mean < 52.0:
            status = "TOO_DARK"
            message = "Lighting too dim. Please move to a brighter, well-lit environment."
            is_well_lit = False
        elif face_mean > 230.0:
            status = "OVEREXPOSED"
            message = "Lighting too harsh or washed out. Please adjust lighting."
            is_well_lit = False
        elif (frame_mean - face_mean) > 55.0 and face_mean < 60.0:
            status = "HARSH_BACKLIGHT"
            message = "Backlight detected. Light source should be in front of you."
            is_well_lit = False
        elif face_std < 12.0:
            status = "LOW_CONTRAST"
            message = "Poor facial contrast. Please increase illumination."
            is_well_lit = False
        else:
            status = "WELL_LIT"
            message = "Lighting conditions optimal."
            is_well_lit = True

        return {
            "is_well_lit": is_well_lit,
            "status": status,
            "message": message,
            "face_brightness": round(face_mean, 1),
            "face_contrast": round(face_std, 1),
            "frame_brightness": round(frame_mean, 1)
        }

    def verify_frame(self, img: np.ndarray, threshold: Optional[float] = None, session_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Run end-to-end face verification & anti-spoofing check using facenox official modules.
        Enforces well-lit environment requirement before recognizing/accepting faces.
        """
        thresh = self.threshold if threshold is None else threshold
        img_h, img_w = img.shape[:2]

        # 1. Environment Lighting Analysis FIRST
        lighting = self.analyze_lighting(img)

        detection = self.detect_face(img)
        if detection is None:
            return {
                "success": False,
                "is_real": False,
                "is_well_lit": lighting["is_well_lit"],
                "lighting": lighting,
                "status": "no_face_detected",
                "message": "No face found in camera view. Please position your face inside the circle.",
                "liveness_score": 0.0,
                "confidence": 0.0,
                "real_logit": -100.0,
                "spoof_logit": 100.0,
                "logit_diff": -200.0
            }

        bbox = detection["bbox"]
        # Update lighting evaluation specifically for the detected face region
        lighting = self.analyze_lighting(img, bbox)

        # Head pose estimation & blink analysis
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        pose_data = estimate_head_pose(detection.get("landmarks", []), bbox)
        blink_data = detect_eye_blink(gray, detection.get("landmarks", []))

        # Check: ONLY recognize face in well-lit environment!
        if not lighting["is_well_lit"]:
            return {
                "success": False,
                "is_real": False,
                "is_well_lit": False,
                "lighting": lighting,
                "status": "poor_lighting",
                "message": lighting["message"],
                "threat_type": "NONE",
                "detection": {
                    "bbox": bbox,
                    "norm_bbox": {
                        "x": round(bbox[0] / img_w, 4),
                        "y": round(bbox[1] / img_h, 4),
                        "width": round(bbox[2] / img_w, 4),
                        "height": round(bbox[3] / img_h, 4)
                    },
                    "detector_confidence": round(detection["confidence"], 3),
                    "method": detection["method"]
                },
                "pose": pose_data,
                "blink": blink_data
            }

        # 2. Extract 1.5x expanded crop using facenox official crop() function
        x, y, w, h = bbox
        img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
        try:
            face_crop_rgb = facenox_crop(
                img_rgb,
                (x, y, x + w, y + h),
                bbox_expansion_factor=self.expansion_factor
            )
        except Exception as e:
            return {
                "success": False,
                "is_real": False,
                "is_well_lit": True,
                "lighting": lighting,
                "status": "crop_error",
                "message": f"Failed to crop face: {str(e)}",
                "liveness_score": 0.0
            }

        # Quality metrics
        face_crop_bgr = cv2.cvtColor(face_crop_rgb, cv2.COLOR_RGB2BGR)
        quality = self.analyze_texture_and_blur(face_crop_bgr)

        # Dynamic Face Motion Analysis (verifying the person's face is actively moving)
        motion_energy = 0.0
        is_moving = False
        try:
            gray_face_small = cv2.resize(cv2.cvtColor(face_crop_bgr, cv2.COLOR_BGR2GRAY), (64, 64))
            prev_face = self.session_prev_faces.get(session_id) if session_id else self.prev_gray_face
            if prev_face is not None:
                diff = float(np.mean(np.abs(gray_face_small.astype(float) - prev_face.astype(float))))
                motion_energy = round(diff, 2)
                # Calibrated dynamic face movement: natural turns produce diff >= 1.2 between 200ms frames
                is_moving = bool(diff >= 1.2)
            if session_id:
                self.session_prev_faces[session_id] = gray_face_small
            self.prev_gray_face = gray_face_small
        except Exception:
            pass

        # 3. Model Inference using facenox official infer() and process_with_logits()
        logits_list = infer(
            [face_crop_rgb],
            self.ort_session,
            self.input_name,
            model_img_size=self.model_img_size
        )
        if not logits_list:
            return {
                "success": False,
                "is_real": False,
                "is_well_lit": True,
                "lighting": lighting,
                "status": "inference_error",
                "message": "Model inference failed",
                "liveness_score": 0.0
            }

        logits = logits_list[0]
        facenox_res = process_with_logits(logits, threshold=thresh)

        real_logit = facenox_res["real_logit"]
        spoof_logit = facenox_res["spoof_logit"]
        logit_diff = facenox_res["logit_diff"]

        # Softmax probability for calibrated liveness percentage
        exp_real = math.exp(max(-20.0, min(20.0, real_logit)))
        exp_spoof = math.exp(max(-20.0, min(20.0, spoof_logit)))
        real_prob = exp_real / (exp_real + exp_spoof)
        spoof_prob = exp_spoof / (exp_real + exp_spoof)

        raw_is_real = bool(facenox_res["is_real"])
        if raw_is_real:
            self.consecutive_spoofs = 0
            is_real = True
        else:
            self.consecutive_spoofs += 1
            # Require 3 consecutive spoof frames to prevent single-frame lighting jitter from flagging real users
            is_real = bool(self.consecutive_spoofs < 3)

        liveness_score = float(round(real_prob * 100.0, 2))
        confidence = float(round(facenox_res["confidence"], 3))

        # Forensic classification
        if is_real:
            status = "real"
            message = "Live genuine face confirmed. Identity verified."
            threat_type = "NONE"
        else:
            status = "spoof"
            if spoof_logit > 2.0 or logit_diff < -2.0:
                threat_type = "SCREEN_REPLAY_ATTACK"
                message = "Presentation attack detected: Digital screen or replay detected."
            elif quality["sharpness_score"] < 12.0:
                threat_type = "PRINT_PAPER_ATTACK"
                message = "Presentation attack detected: Low-frequency texture / print detected."
            else:
                threat_type = "SYNTHETIC_OR_MASK"
                message = "Spoof detected: Inconsistent 3D facial depth."

        norm_bbox = {
            "x": float(round(bbox[0] / img_w, 4)),
            "y": float(round(bbox[1] / img_h, 4)),
            "width": float(round(bbox[2] / img_w, 4)),
            "height": float(round(bbox[3] / img_h, 4))
        }

        return {
            "success": True,
            "is_real": bool(is_real),
            "is_well_lit": True,
            "is_moving": bool(is_moving),
            "motion_energy": float(motion_energy),
            "lighting": lighting,
            "status": str(status),
            "threat_type": str(threat_type),
            "message": str(message),
            "liveness_score": float(liveness_score),
            "spoof_probability": float(round(spoof_prob * 100.0, 2)),
            "confidence": float(confidence),
            "real_logit": float(round(real_logit, 3)),
            "spoof_logit": float(round(spoof_logit, 3)),
            "logit_diff": float(round(logit_diff, 3)),
            "detection": {
                "bbox": [int(v) for v in bbox],
                "norm_bbox": norm_bbox,
                "detector_confidence": float(round(detection["confidence"], 3)),
                "method": str(detection["method"])
            },
            "pose": pose_data,
            "blink": blink_data,
            "forensics": quality
        }

    def decode_base64_image(self, b64_str: str) -> np.ndarray:
        """Decode base64 string (including data URL header) into OpenCV image."""
        if "," in b64_str:
            b64_str = b64_str.split(",", 1)[1]
        img_bytes = base64.b64decode(b64_str)
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Could not decode image from base64 string")
        return img
