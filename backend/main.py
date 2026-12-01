"""
FastAPI Server for Dating App Biometric Face Verification & Anti-Spoofing System
Matching dating app sleek dark UI/UX with MiniFASNetV2-SE ONNX model.
"""

import os
import sys
import time
from pathlib import Path
from typing import Optional, Dict, Any, List

from fastapi import FastAPI, HTTPException, Body, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import numpy as np
import cv2
import base64

from backend.core.antispoof import AntiSpoofEngine
from backend.core.liveness_challenges import ChallengeManager
from backend.core.geo import encode_geohash, sanitize_coordinates
from backend.core.user_store import UserStore

app = FastAPI(
    title="Dating App Biometric Face Verification API",
    description="Anti-spoofing and liveness detection powered by facenox/face-antispoof-onnx",
    version="1.0.0"
)

# Enable CORS for local dev (Vite on port 5173 / localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize engines
engine = AntiSpoofEngine()
challenge_mgr = ChallengeManager()
user_store = UserStore()

DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"


class VerifyRequest(BaseModel):
    image: str
    session_id: Optional[str] = None
    user_id: Optional[str] = "user_default"
    threshold: Optional[float] = 0.0
    motion_hint: Optional[str] = None
    client_blinks: Optional[int] = None


class StartSessionRequest(BaseModel):
    user_id: Optional[str] = "user_default"
    challenge_ids: Optional[list] = None
    challenge_order: Optional[list] = None


class LocationUpdateRequest(BaseModel):
    lat: float = Field(..., ge=-90.0, le=90.0)
    lng: float = Field(..., ge=-180.0, le=180.0)
    city: Optional[str] = None


class UserUpsertRequest(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=18, le=120)
    city: Optional[str] = None
    bio: Optional[str] = None
    avatar: Optional[str] = None
    photos: Optional[List[str]] = None
    looking_for: Optional[List[str]] = None
    interests: Optional[List[str]] = None
    is_verified: Optional[bool] = None
    lat: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    lng: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    max_distance_km: Optional[int] = Field(default=None, ge=1, le=500)
    incognito: Optional[bool] = None


@app.get("/api/challenges")
def list_challenges():
    """List all available active liveness poses (blink, turn left/right, up/down)."""
    return {
        "challenges": challenge_mgr.get_all_available_challenges()
    }


@app.get("/api/status")
def get_status():
    """Health check & inference runtime specs."""
    providers = engine.ort_session.get_providers()
    return {
        "status": "online",
        "service": "biometric_anti_spoofing",
        "model": "MiniFASNetV2-SE-ONNX (facenox)",
        "model_size_kb": 611,
        "detector": "OpenCV FaceDetectorYN / YuNet (122KB)",
        "input_resolution": "128x128 RGB",
        "execution_providers": providers,
        "device": "GPU" if "CUDAExecutionProvider" in providers else "CPU",
        "protection_tier": "Enterprise Biometric Defense (Presentation Attack Detection ISO/IEC 30107-3 compliant)"
    }


@app.post("/api/session/start")
def start_verification_session(payload: StartSessionRequest = Body(default=StartSessionRequest())):
    """Initialize a multi-step biometric challenge session."""
    session_info = challenge_mgr.create_session(
        user_id=payload.user_id,
        challenge_order=payload.challenge_order
    )
    return {
        "success": True,
        **session_info,
        "instruction": "Position your face in the biometric oval. Verification will start automatically."
    }


@app.post("/api/verify")
def verify_image(req: VerifyRequest):
    """
    Main verification endpoint.
    Takes webcam frame snapshot, runs face detection + MiniFASNet anti-spoofing analysis.
    """
    if not req.image:
        raise HTTPException(status_code=400, detail="Image base64 data is required")

    try:
        cv_img = engine.decode_base64_image(req.image)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Image decoding failed: {str(e)}")

    # Run core anti-spoof detection with session-aware face motion tracking
    result = engine.verify_frame(cv_img, threshold=req.threshold, session_id=req.session_id)
    
    # Detailed log
    det = result.get("detection", {})
    pose = result.get("pose", {})
    lit = result.get("lighting", {})
    print(
        f"[VERIFY] face={det.get('method')} conf={det.get('detector_confidence')} "
        f"is_real={result.get('is_real')} diff={result.get('logit_diff')} "
        f"lighting={lit.get('status')} ({lit.get('face_brightness')}) "
        f"threat={result.get('threat_type')} pose={pose.get('pose_label')} yaw={pose.get('yaw_deg')}"
    )

    # If part of a session, progress challenge
    if req.session_id:
        session_update = challenge_mgr.process_frame_for_session(
            session_id=req.session_id,
            frame_result=result,
            motion_hint=req.motion_hint,
            client_blinks=req.client_blinks
        )
        return {
            **result,
            "session": session_update
        }

    return result


@app.get("/api/sample-cases")
def get_sample_test_cases():
    """
    Provides pre-generated test cases (e.g. simulated real face, digital screen replay, paper print)
    for interactive verification testing in UI.
    """
    def to_b64(img_arr):
        _, buffer = cv2.imencode('.jpg', img_arr)
        return "data:image/jpeg;base64," + base64.b64encode(buffer).decode('utf-8')

    h, w = 360, 360
    real_mock = np.zeros((h, w, 3), dtype=np.uint8)
    real_mock[:] = (20, 24, 32)
    cv2.ellipse(real_mock, (w//2, h//2), (90, 120), 0, 0, 360, (180, 195, 220), -1)
    cv2.circle(real_mock, (w//2 - 35, h//2 - 25), 14, (70, 80, 95), -1)
    cv2.circle(real_mock, (w//2 + 35, h//2 - 25), 14, (70, 80, 95), -1)
    cv2.ellipse(real_mock, (w//2, h//2 + 45), (32, 14), 0, 0, 180, (90, 100, 170), -1)
    real_mock = cv2.GaussianBlur(real_mock, (15, 15), 0)

    spoof_screen = real_mock.copy()
    for y in range(0, h, 4):
        spoof_screen[y:y+2, :, :] = np.clip(spoof_screen[y:y+2, :, :].astype(int) + 50, 0, 255).astype(np.uint8)
    cv2.circle(spoof_screen, (w - 70, 60), 45, (255, 255, 255), -1)

    spoof_paper = np.zeros((h, w, 3), dtype=np.uint8)
    spoof_paper[:] = (10, 10, 10)
    cv2.rectangle(spoof_paper, (60, 40), (w-60, h-40), (140, 140, 140), -1)
    cv2.putText(spoof_paper, "PHOTO COPY", (w//2 - 80, h//2), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (40, 40, 40), 2)

    return {
        "cases": [
            {
                "id": "real_mock",
                "name": "Live Human Face",
                "description": "Natural skin tone, 3D volumetric contour, dynamic reflections.",
                "expected": "real",
                "image": to_b64(real_mock)
            },
            {
                "id": "screen_spoof",
                "name": "Smartphone Screen Replay",
                "description": "Simulates face shown on iPhone/iPad screen (Moiré pattern & glare).",
                "expected": "spoof",
                "image": to_b64(spoof_screen)
            },
            {
                "id": "paper_spoof",
                "name": "Printed Photo Attack",
                "description": "Simulates 2D paper printout presentation attack.",
                "expected": "spoof",
                "image": to_b64(spoof_paper)
            }
        ]
    }


@app.get("/api/users/nearby")
def get_nearby_users(
    user_id: Optional[str] = Query(default=None),
    geohash: Optional[str] = Query(default=None, min_length=1, max_length=12),
    lat: Optional[float] = Query(default=None, ge=-90.0, le=90.0),
    lng: Optional[float] = Query(default=None, ge=-180.0, le=180.0),
    max_distance_km: Optional[float] = Query(default=None, gt=0.0, le=500.0),
    limit: int = Query(default=50, ge=1, le=100),
):
    """
    Zero-cost nearby user discovery using geohash string-prefix matching
    across the user's current cell and its 8 adjacent neighbor cells.
    All exact distance calculations happen locally on the client device.
    """
    target_geohash = geohash.strip().lower() if geohash else None

    if not target_geohash and lat is not None and lng is not None:
        r_lat, r_lng = sanitize_coordinates(lat, lng)
        target_geohash = encode_geohash(r_lat, r_lng, precision=5)

    if not target_geohash and user_id:
        current_user = user_store.get_user(user_id)
        if current_user and current_user.get("geohash"):
            target_geohash = current_user["geohash"]

    if not target_geohash:
        raise HTTPException(
            status_code=400,
            detail="Provide geohash, lat/lng, or a user_id with a stored location",
        )

    try:
        result = user_store.find_nearby_users(
            geohash=target_geohash,
            exclude_user_id=user_id,
            max_distance_km=max_distance_km,
            limit=limit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return {
        "geohash": target_geohash,
        "search_prefixes": result["search_prefixes"],
        "count": len(result["profiles"]),
        "profiles": result["profiles"],
    }


@app.get("/api/users/{user_id}")
def get_user_profile(user_id: str):
    """Fetch a user profile including truncated coordinates and 5-char geohash."""
    user = user_store.get_user(user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@app.put("/api/users/{user_id}")
def upsert_user_profile(user_id: str, payload: UserUpsertRequest):
    """Create or update a user profile (coordinates are automatically truncated to 3 decimals)."""
    data = {k: v for k, v in payload.model_dump().items() if v is not None}
    data["id"] = user_id
    try:
        return user_store.upsert_user(data)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.put("/api/users/{user_id}/location")
def update_user_location(user_id: str, payload: LocationUpdateRequest):
    """
    Privacy-first location update:
    Truncates lat/lng to 3 decimal places (~110m precision) and stores a 5-char geohash.
    """
    try:
        updated = user_store.update_location(
            user_id=user_id,
            lat=payload.lat,
            lng=payload.lng,
            city=payload.city,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    return {
        "id": updated["id"],
        "lat": updated["lat"],
        "lng": updated["lng"],
        "geohash": updated["geohash"],
        "city": updated["city"],
        "updated_at": updated["updated_at"],
    }


# Mount built frontend assets
if DIST_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(DIST_DIR / "assets")), name="assets")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        file_path = DIST_DIR / full_path
        if file_path.exists() and file_path.is_file():
            return FileResponse(file_path)
        return FileResponse(DIST_DIR / "index.html")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=False)
