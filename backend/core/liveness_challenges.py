"""
Streamlined 3-Step Active Liveness Challenge Engine:
1. Blink (3 times)
2. Turn Head (Left or Right randomly shuffled per user/session)
3. Turn Head (Opposite direction)
4. Automatic Finish -> Verified Member!

Runs passively with facenox/face-antispoof-onnx (MiniFASNetV2-SE).
Enforces well-lit environment gating before challenge progress.
"""

import time
import random
import uuid
from typing import Dict, Any, List, Optional

BLINK_STEP = {
    "id": "blink",
    "name": "Blink",
    "instruction": "Blink your eyes 3 times",
    "detail": "Natural eye blinks to confirm liveness",
    "target_count": 3,
    "direction": "BLINK"
}

TURN_RIGHT_STEP = {
    "id": "turn_right",
    "name": "Turn Right",
    "instruction": "Turn your head right",
    "detail": "Turn your head slightly to the right",
    "target_count": 1,
    "direction": "RIGHT"
}

TURN_LEFT_STEP = {
    "id": "turn_left",
    "name": "Turn Left",
    "instruction": "Turn your head left",
    "detail": "Turn your head slightly to the left",
    "target_count": 1,
    "direction": "LEFT"
}


class ChallengeManager:
    def __init__(self):
        self.sessions: Dict[str, Dict[str, Any]] = {}

    def get_all_available_challenges(self) -> List[Dict[str, Any]]:
        return [BLINK_STEP, TURN_RIGHT_STEP, TURN_LEFT_STEP]

    def create_session(
        self,
        user_id: str = "user_anonymous",
        session_id: Optional[str] = None,
        challenge_order: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Create a clean 3-step verification session with randomized left/right turn order."""
        if not session_id:
            session_id = f"vsec_{uuid.uuid4().hex[:10]}"

        if challenge_order and len(challenge_order) == 3:
            step_map = {
                "LEFT": TURN_LEFT_STEP,
                "RIGHT": TURN_RIGHT_STEP,
                "CENTER": BLINK_STEP,
                "BLINK": BLINK_STEP
            }
            steps = [step_map.get(str(t).upper(), BLINK_STEP) for t in challenge_order]
        else:
            # Default: Shuffled turn direction, center blink in between or start
            turn_options = [TURN_RIGHT_STEP, TURN_LEFT_STEP]
            random.shuffle(turn_options)
            steps = [
                turn_options[0],   # Step 1: Turn head
                BLINK_STEP,        # Step 2: Center & Blink 3 times
                turn_options[1]    # Step 3: Turn head opposite direction
            ]

        session = {
            "session_id": session_id,
            "user_id": user_id,
            "created_at": time.time(),
            "steps": steps,
            "current_step_index": 0,
            "blink_count": 0,
            "turn_hold_count": 0,
            "step_baseline_yaw": None,
            "motion_detected_in_step": False,
            "is_verified": False,
            "verification_token": None,
            "history": []
        }
        self.sessions[session_id] = session
        return {
            "session_id": session_id,
            "steps": steps,
            "current_step": steps[0]
        }

    def process_frame_for_session(
        self,
        session_id: str,
        frame_result: Dict[str, Any],
        motion_hint: Optional[str] = None,
        client_blinks: Optional[int] = None
    ) -> Dict[str, Any]:
        """Evaluate current frame for the 3 steps and advance automatically."""
        if not session_id:
            session_id = f"vsec_{uuid.uuid4().hex[:10]}"

        session = self.sessions.get(session_id)
        if not session:
            self.create_session(session_id=session_id)
            session = self.sessions[session_id]

        if session["is_verified"]:
            return {
                "session_id": session_id,
                "is_verified": True,
                "verification_token": session["verification_token"],
                "status": "already_verified",
                "progress_percentage": 100,
                "current_step_index": len(session["steps"])
            }

        cur_idx = session["current_step_index"]
        cur_step = session["steps"][cur_idx]
        step_id = cur_step["id"]

        is_real = frame_result.get("is_real", True)
        is_well_lit = frame_result.get("is_well_lit", True)
        lighting = frame_result.get("lighting", {})
        pose = frame_result.get("pose", {})
        blink = frame_result.get("blink", {})

        # REQUIREMENT: ONLY recognize and progress challenge in a well-lit environment!
        if not is_well_lit:
            progress = int((cur_idx / len(session["steps"])) * 100)
            return {
                "session_id": session_id,
                "is_verified": False,
                "all_passed": False,
                "is_well_lit": False,
                "lighting_status": lighting.get("status", "TOO_DARK"),
                "lighting_message": lighting.get("message", "Well-lit environment required. Please face a light source."),
                "current_step_index": cur_idx,
                "current_step": cur_step,
                "blink_count": session.get("blink_count", 0),
                "progress_percentage": progress,
                "pose": pose,
                "blink": blink
            }

        action_passed = False
        is_moving = bool(frame_result.get("is_moving", False) or (frame_result.get("motion_energy", 0) >= 1.2))
        if is_moving:
            session["motion_detected_in_step"] = True

        motion_verified = bool(session.get("motion_detected_in_step", False) or is_moving)

        # Baseline yaw tracking for relative head rotation
        if session.get("step_baseline_yaw") is None and (pose.get("is_looking_straight", False) or abs(pose.get("yaw_deg", 0.0)) <= 4.0):
            session["step_baseline_yaw"] = pose.get("yaw_deg", 0.0)

        base_yaw = session.get("step_baseline_yaw", 0.0)
        if base_yaw is None:
            base_yaw = 0.0
        yaw = pose.get("yaw_deg", 0.0)
        yaw_delta = yaw - base_yaw

        if step_id == "blink":
            # Detect natural blinks while face is centered / looking straight
            is_straight = bool(pose.get("is_looking_straight", True) or abs(yaw) <= 5.0)
            if client_blinks is not None and client_blinks > session["blink_count"]:
                session["blink_count"] = min(3, client_blinks)

            if (blink.get("is_blinking", False) or motion_hint == "blink") and is_straight:
                session["blink_count"] = min(3, session["blink_count"] + 1)

            if session["blink_count"] >= cur_step["target_count"]:
                action_passed = True
                session["step_baseline_yaw"] = None
                session["motion_detected_in_step"] = False

        elif step_id == "turn_right":
            # Detect deliberate rightward turn with relative rotation from baseline or calibrated pose
            is_straight = bool(pose.get("is_looking_straight", False) or (abs(yaw_delta) <= 3.0 and abs(yaw) <= 4.0))
            is_turned = bool((pose.get("is_turned_right", False) or yaw_delta >= 5.0 or yaw >= 7.0) and not is_straight)

            if is_straight:
                session["turn_hold_count"] = 0
            elif is_turned and motion_verified:
                session["turn_hold_count"] = session.get("turn_hold_count", 0) + 1
                if session["turn_hold_count"] >= 2:
                    action_passed = True
                    session["turn_hold_count"] = 0
                    session["step_baseline_yaw"] = None
                    session["motion_detected_in_step"] = False
            else:
                session["turn_hold_count"] = max(0, session.get("turn_hold_count", 0) - 1)

        elif step_id == "turn_left":
            # Detect deliberate leftward turn with relative rotation from baseline or calibrated pose
            is_straight = bool(pose.get("is_looking_straight", False) or (abs(yaw_delta) <= 3.0 and abs(yaw) <= 4.0))
            is_turned = bool((pose.get("is_turned_left", False) or yaw_delta <= -5.0 or yaw <= -7.0) and not is_straight)

            if is_straight:
                session["turn_hold_count"] = 0
            elif is_turned and motion_verified:
                session["turn_hold_count"] = session.get("turn_hold_count", 0) + 1
                if session["turn_hold_count"] >= 2:
                    action_passed = True
                    session["turn_hold_count"] = 0
                    session["step_baseline_yaw"] = None
                    session["motion_detected_in_step"] = False
            else:
                session["turn_hold_count"] = max(0, session.get("turn_hold_count", 0) - 1)

        if action_passed:
            session["current_step_index"] += 1
            if session["current_step_index"] >= len(session["steps"]):
                # All 3 steps complete! Automatically verified!
                session["is_verified"] = True
                verification_token = f"VMF_{uuid.uuid4().hex.upper()}"
                session["verification_token"] = verification_token
                return {
                    "session_id": session_id,
                    "is_verified": True,
                    "all_passed": True,
                    "current_step_index": 3,
                    "verification_token": verification_token,
                    "badge": "VERIFIED_MEMBER",
                    "message": "Verification complete! ❖ VERIFIED MEMBER badge unlocked.",
                    "progress_percentage": 100
                }
            else:
                next_step = session["steps"][session["current_step_index"]]
                progress = int((session["current_step_index"] / len(session["steps"])) * 100)
                return {
                    "session_id": session_id,
                    "is_verified": False,
                    "all_passed": False,
                    "current_step_index": session["current_step_index"],
                    "step_passed": step_id,
                    "next_step": next_step,
                    "blink_count": session.get("blink_count", 0),
                    "progress_percentage": progress
                }

        # Still on current step
        progress = int((cur_idx / len(session["steps"])) * 100)
        return {
            "session_id": session_id,
            "is_verified": False,
            "all_passed": False,
            "current_step_index": cur_idx,
            "current_step": cur_step,
            "blink_count": session.get("blink_count", 0),
            "progress_percentage": progress,
            "pose": pose,
            "blink": blink
        }
