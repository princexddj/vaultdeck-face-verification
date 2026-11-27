"""
Head Pose & Facial Action Estimator for Active Liveness Challenges:
- Turn Left / Right (Yaw)
- Look Up / Down (Pitch)
- Eye Blink Detection (EAR & Luminance Variance)
Calibrated for natural, effortless user interaction in mobile & webcam selfie mode.
All boolean returns are native Python bools for clean JSON serialization.
"""

import math
import numpy as np
from typing import Dict, Any, List, Optional, Tuple


def estimate_head_pose(landmarks: List[List[float]], bbox: Tuple[int, int, int, int]) -> Dict[str, Any]:
    """
    Estimate head orientation (yaw, pitch, roll) from 5 facial keypoints:
    [right_eye, left_eye, nose_tip, mouth_right, mouth_left].
    Calibrated for front camera (mirrored selfie video) where:
    - Turning head to user's right moves nose towards image right (positive yaw)
    - Turning head to user's left moves nose towards image left (negative yaw)
    """
    if not landmarks or len(landmarks) < 5:
        return {
            "has_landmarks": False,
            "yaw_deg": 0.0,
            "pitch_deg": 0.0,
            "roll_deg": 0.0,
            "pose_label": "NEUTRAL",
            "is_looking_straight": True,
            "is_turned_left": False,
            "is_turned_right": False,
            "is_looking_up": False,
            "is_looking_down": False
        }

    pts = np.array(landmarks, dtype=np.float32)
    # Find the two eye coordinates (independent of index order)
    eye_pts = pts[:2]
    # eye_left_img has smaller x, eye_right_img has larger x
    if eye_pts[0][0] < eye_pts[1][0]:
        eye_left_img = eye_pts[0]
        eye_right_img = eye_pts[1]
    else:
        eye_left_img = eye_pts[1]
        eye_right_img = eye_pts[0]

    nose = pts[2]
    mouth_r = pts[3]
    mouth_l = pts[4]

    # Roll calculation (angle between the two eyes)
    dx = float(eye_right_img[0] - eye_left_img[0])
    dy = float(eye_right_img[1] - eye_left_img[1])
    roll_rad = math.atan2(dy, dx)
    roll_deg = round(math.degrees(roll_rad), 1)

    # Eye midpoint and horizontal distance
    eye_mid_x = (eye_left_img[0] + eye_right_img[0]) / 2.0
    eye_mid_y = (eye_left_img[1] + eye_right_img[1]) / 2.0
    eye_dist = max(1.0, math.hypot(dx, dy))

    # Mouth midpoint
    mouth_mid_y = (mouth_r[1] + mouth_l[1]) / 2.0
    face_v_span = max(1.0, mouth_mid_y - eye_mid_y)

    # 1. Yaw (Turn Left vs Right):
    yaw_ratio = float((nose[0] - eye_mid_x) / (eye_dist * 0.5))
    yaw_deg = round(float(yaw_ratio * 30.0), 1)

    # Secondary ratio check: relative distance of nose to left vs right eye
    dist_l = float(abs(nose[0] - eye_left_img[0]))
    dist_r = float(abs(eye_right_img[0] - nose[0]))
    ratio_right = float(dist_l / (dist_r + 1e-4))  # nose is closer to right eye when turned right
    ratio_left = float(dist_r / (dist_l + 1e-4))   # nose is closer to left eye when turned left

    # 2. Pitch (Tilt Up vs Down):
    nose_rel_y = float((nose[1] - eye_mid_y) / face_v_span)
    pitch_offset = nose_rel_y - 0.48
    pitch_deg = round(float(pitch_offset * 50.0), 1)

    # Calibrated head turn thresholds for natural, effortless user interaction:
    # A center face naturally has yaw within [-4.0, +4.0] and ratios under 1.22.
    is_looking_straight = bool(abs(yaw_deg) <= 4.0 and ratio_right < 1.22 and ratio_left < 1.22)
    
    # Deliberate head turn: detects natural head rotation without requiring extreme neck strain.
    is_turned_right = bool(((yaw_deg >= 5.5 and ratio_right >= 1.24) or yaw_deg >= 7.5 or (ratio_right >= 1.36 and yaw_deg > 3.0)) and not is_looking_straight)
    is_turned_left = bool(((yaw_deg <= -5.5 and ratio_left >= 1.24) or yaw_deg <= -7.5 or (ratio_left >= 1.36 and yaw_deg < -3.0)) and not is_looking_straight)
    is_looking_up = bool(pitch_deg < -8.0 and not is_turned_right and not is_turned_left and not is_looking_straight)
    is_looking_down = bool(pitch_deg > 8.0 and not is_turned_right and not is_turned_left and not is_looking_straight)

    if is_turned_right:
        pose_label = "TURN_RIGHT"
    elif is_turned_left:
        pose_label = "TURN_LEFT"
    elif is_looking_straight:
        pose_label = "LOOK_STRAIGHT"
    elif is_looking_up:
        pose_label = "LOOK_UP"
    elif is_looking_down:
        pose_label = "LOOK_DOWN"
    else:
        pose_label = "LOOK_STRAIGHT"

    return {
        "has_landmarks": True,
        "yaw_deg": float(yaw_deg),
        "pitch_deg": float(pitch_deg),
        "roll_deg": float(roll_deg),
        "pose_label": pose_label,
        "is_looking_straight": is_looking_straight,
        "is_turned_left": is_turned_left,
        "is_turned_right": is_turned_right,
        "is_looking_up": is_looking_up,
        "is_looking_down": is_looking_down,
        "dist_ratio_right": round(float(ratio_right), 2),
        "dist_ratio_left": round(float(ratio_left), 2),
        "keypoints": {
            "eye_left": [float(x) for x in eye_left_img],
            "eye_right": [float(x) for x in eye_right_img],
            "nose": [float(x) for x in nose],
            "mouth_right": [float(x) for x in mouth_r],
            "mouth_left": [float(x) for x in mouth_l]
        }
    }


def detect_eye_blink(
    img_gray: np.ndarray, landmarks: List[List[float]], prev_eye_variances: Optional[List[float]] = None
) -> Dict[str, Any]:
    """
    Detect blink event by analyzing eye crop vertical edge gradient variance.
    When eyes are open, the pupil and sclera create sharp horizontal edges (high vertical gradient ~30000).
    When eyes close, the eyelid is smooth skin, causing vertical gradient variance to drop below 9500.
    """
    if not landmarks or len(landmarks) < 2 or img_gray is None:
        return {"is_blinking": False, "gradient_variance": 20000.0}

    import cv2
    h, w = img_gray.shape[:2]
    l_eye = landmarks[0]
    r_eye = landmarks[1]

    dx = float(r_eye[0] - l_eye[0])
    dy = float(r_eye[1] - l_eye[1])
    eye_dist = max(1.0, math.hypot(dx, dy))
    eye_box_size = int(max(10, eye_dist * 0.22))

    vertical_gradients = []
    for eye_pt in [l_eye, r_eye]:
        ex, ey = int(eye_pt[0]), int(eye_pt[1])
        x1 = max(0, ex - eye_box_size)
        y1 = max(0, ey - eye_box_size // 2)
        x2 = min(w, ex + eye_box_size)
        y2 = min(h, ey + eye_box_size // 2)

        if x2 > x1 and y2 > y1:
            eye_crop = img_gray[y1:y2, x1:x2]
            grad_y = cv2.Sobel(eye_crop, cv2.CV_64F, 0, 1, ksize=3)
            var = float(np.var(grad_y))
            vertical_gradients.append(var)

    current_grad_var = float(np.mean(vertical_gradients)) if vertical_gradients else 20000.0

    # Eyelid closed threshold: vertical gradient drops below 9500
    is_closed = bool(current_grad_var < 9500.0)

    return {
        "is_blinking": is_closed,
        "gradient_variance": round(float(current_grad_var), 1)
    }
