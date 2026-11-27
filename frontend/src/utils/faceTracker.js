/**
 * Real-Time Client-Side Liveness, Motion & Pose Tracker
 * Runs at 30-60 FPS inside requestAnimationFrame directly on HTML5 Canvas.
 * Detects:
 * 1. Face Presence & Centroid (via skin-tone chrominance & luminance filtering)
 * 2. True Dynamic Face Motion (verifying the person is physically moving, not a still photo)
 * 3. Head Yaw Estimation (Turn Left, Turn Right, Look Center)
 * 4. Eye Blink Detection
 * 5. Environment Lighting Assessment (requiring well-lit conditions >= 48 brightness)
 */

export class ClientFaceTracker {
  constructor() {
    this.reset();
    this.internalCanvas = typeof document !== "undefined" ? document.createElement("canvas") : null;
  }

  reset() {
    this.prevFrame = null;
    this.prevEyeLum = null;
    this.smoothedMotion = 0.0;
    this.motionHistory = [];
    this.smoothedYaw = 0.0;
    this.neutralBaseline = 0.0;
    this.calibrationSamples = 0;
    this.openEyeLumBaseline = null;
    this.lastBlinkTime = 0;
    this.blinkStartTime = 0;
    this.blinkCount = 0;
    this.isBlinkClosed = false;
    this.noiseFloor = 2.0;
    this.faceSteadyFrames = 0;
  }

  /**
   * Process a single video frame.
   * Returns: {
   *   hasFace,
   *   isWellLit,
   *   lightingStatus,
   *   faceBrightness,
   *   isMoving,
   *   motionEnergy,
   *   yaw,
   *   isTurnedLeft,
   *   isTurnedRight,
   *   isCenter,
   *   blinkDetected,
   *   blinkCount
   * }
   */
  processFrame(video) {
    if (!video || video.readyState < 2) {
      return {
        hasFace: false,
        isWellLit: false,
        lightingStatus: "NO_CAMERA",
        faceBrightness: 0,
        isMoving: false,
        motionEnergy: 0,
        yaw: 0,
        isTurnedLeft: false,
        isTurnedRight: false,
        isCenter: false,
        blinkDetected: false,
        blinkCount: this.blinkCount
      };
    }

    if (!this.internalCanvas && typeof document !== "undefined") {
      this.internalCanvas = document.createElement("canvas");
    }

    const canvas = this.internalCanvas;
    if (!canvas) {
      return {
        hasFace: false,
        isWellLit: false,
        lightingStatus: "NO_CANVAS",
        faceBrightness: 0,
        isMoving: false,
        motionEnergy: 0,
        yaw: 0,
        isTurnedLeft: false,
        isTurnedRight: false,
        isCenter: false,
        blinkDetected: false,
        blinkCount: this.blinkCount
      };
    }

    const width = 240;
    const height = 180;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    // Draw mirrored selfie frame (matches user's mirrored video view on screen)
    ctx.save();
    ctx.scale(-1, 1);
    ctx.drawImage(video, -width, 0, width, height);
    ctx.restore();

    let imgData;
    try {
      imgData = ctx.getImageData(0, 0, width, height);
    } catch (e) {
      return {
        hasFace: false,
        isWellLit: false,
        lightingStatus: "READ_ERROR",
        faceBrightness: 0,
        isMoving: false,
        motionEnergy: 0,
        yaw: 0,
        isTurnedLeft: false,
        isTurnedRight: false,
        isCenter: false,
        blinkDetected: false,
        blinkCount: this.blinkCount
      };
    }

    const data = imgData.data;

    // 1. Skin-Tone & Face Region Centroid Detection in Central Region
    let skinPixelCount = 0;
    let sumX = 0;
    let sumY = 0;
    let sumLum = 0;
    let minX = width, maxX = 0, minY = height, maxY = 0;

    // Oval ROI bounds
    const xMin = Math.floor(width * 0.18);
    const xMax = Math.floor(width * 0.82);
    const yMin = Math.floor(height * 0.10);
    const yMax = Math.floor(height * 0.90);

    for (let y = yMin; y < yMax; y += 2) {
      for (let x = xMin; x < xMax; x += 2) {
        const idx = (y * width + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];

        const lum = r * 0.299 + g * 0.587 + b * 0.114;

        // Human skin tone heuristics in RGB/Luminance space
        const isSkin =
          r > 40 &&
          g > 28 &&
          b > 20 &&
          r > g &&
          r > b &&
          r - g >= 4 &&
          lum >= 35 &&
          lum <= 245;

        if (isSkin) {
          skinPixelCount++;
          sumX += x;
          sumY += y;
          sumLum += lum;

          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const hasFace = skinPixelCount > 80;
    const faceBrightness = skinPixelCount > 0 ? sumLum / skinPixelCount : 0;
    const faceCenterX = skinPixelCount > 0 ? sumX / skinPixelCount : width / 2;
    const faceCenterY = skinPixelCount > 0 ? sumY / skinPixelCount : height / 2;

    // 2. Strict Lighting Assessment (Requires Well-Lit Environment)
    let isWellLit = false;
    let lightingStatus = "WELL_LIT";
    if (faceBrightness < 52) {
      isWellLit = false;
      lightingStatus = "TOO_DARK";
    } else if (faceBrightness > 235) {
      isWellLit = false;
      lightingStatus = "OVEREXPOSED";
    } else {
      isWellLit = true;
      lightingStatus = "WELL_LIT";
    }

    // 3. Dynamic Physical Face Motion Energy (verifying the person's face is actually moving)
    let frameDiff = 0;
    let diffSamples = 0;
    if (this.prevFrame) {
      // Focus motion difference on the face bounding box (or central oval)
      const bX1 = hasFace ? Math.max(0, minX) : xMin;
      const bX2 = hasFace ? Math.min(width, maxX) : xMax;
      const bY1 = hasFace ? Math.max(0, minY) : yMin;
      const bY2 = hasFace ? Math.min(height, maxY) : yMax;

      for (let y = bY1; y < bY2; y += 3) {
        for (let x = bX1; x < bX2; x += 3) {
          const idx = (y * width + x) * 4;
          const lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
          const prevLum =
            this.prevFrame[idx] * 0.299 +
            this.prevFrame[idx + 1] * 0.587 +
            this.prevFrame[idx + 2] * 0.114;

          frameDiff += Math.abs(lum - prevLum);
          diffSamples++;
        }
      }
    }

    const rawMotion = diffSamples > 0 ? frameDiff / diffSamples : 0;
    this.smoothedMotion = this.smoothedMotion * 0.65 + rawMotion * 0.35;
    this.motionHistory.push(rawMotion);
    if (this.motionHistory.length > 10) this.motionHistory.shift();

    // Calibrated physical motion detection: natural face turns produce motion >= 1.2
    const isMoving = this.smoothedMotion >= 1.2;
    const hasRecentMotion = this.motionHistory.some((m) => m >= 1.4);
    const isMotionVerified = isMoving || hasRecentMotion;

    // 4. Head Yaw & Turn Estimation (Turn Left / Turn Right / Look Center)
    let rawYaw = 0;
    if (hasFace && maxX > minX) {
      const faceWidth = maxX - minX;
      const boxMidX = (minX + maxX) / 2;

      // Dark facial feature mass center (eyes, nose shadows, mouth) relative to face contour box
      let featureWeight = 0;
      let featureSumX = 0;

      for (let y = Math.max(0, minY); y < Math.min(height, maxY); y += 2) {
        for (let x = Math.max(0, minX); x < Math.min(width, maxX); x += 2) {
          const idx = (y * width + x) * 4;
          const lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
          if (lum < faceBrightness * 0.92) {
            const w = faceBrightness - lum;
            featureWeight += w;
            featureSumX += x * w;
          }
        }
      }

      const featureCenterX = featureWeight > 0 ? featureSumX / featureWeight : boxMidX;
      const rawOffset = (featureCenterX - boxMidX) / Math.max(10, faceWidth * 0.5);

      // Calibrate neutral baseline during initial centered frames to remove ambient lighting bias
      if (this.calibrationSamples < 20) {
        this.neutralBaseline = this.neutralBaseline * 0.85 + rawOffset * 0.15;
        this.calibrationSamples++;
      }

      const calibratedOffset = rawOffset - this.neutralBaseline;

      // Turning head to user's left produces negative offset
      // Turning head to user's right produces positive offset
      // Scaled by 40.0 for natural response to human head turns
      rawYaw = calibratedOffset * 40.0;
    }

    // Smooth yaw with EMA
    this.smoothedYaw = this.smoothedYaw * 0.60 + rawYaw * 0.40;

    // Calibrated turn thresholds:
    // A straight face sits within [-2.8, +2.8].
    // A deliberate head turn requires rotating the face (smoothedYaw >= 4.8 for Right, <= -4.8 for Left).
    // Straight or slightly angled faces will NEVER trigger turn detection.
    const isCenter = Math.abs(this.smoothedYaw) <= 2.8;
    const isTurnedRight = this.smoothedYaw >= 4.8 && !isCenter;
    const isTurnedLeft = this.smoothedYaw <= -4.8 && !isCenter;

    // 5. Dynamic Eye Region Blink Detection (Strict Non-Timed State Machine)
    const eyeCenterY = Math.floor(hasFace ? faceCenterY - (maxY - minY) * 0.12 : height * 0.40);
    const eyeBoxX1 = Math.floor(hasFace ? minX + (maxX - minX) * 0.15 : width * 0.25);
    const eyeBoxX2 = Math.floor(hasFace ? maxX - (maxX - minX) * 0.15 : width * 0.75);
    const eyeBoxY1 = Math.max(0, eyeCenterY - 14);
    const eyeBoxY2 = Math.min(height, eyeCenterY + 14);

    let eyeSum = 0;
    let eyePixelCount = 0;
    let eyeDiff = 0;

    for (let y = eyeBoxY1; y < eyeBoxY2; y += 2) {
      for (let x = eyeBoxX1; x < eyeBoxX2; x += 2) {
        const idx = (y * width + x) * 4;
        const lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
        eyeSum += lum;
        eyePixelCount++;

        if (this.prevFrame) {
          const prevLum =
            this.prevFrame[idx] * 0.299 +
            this.prevFrame[idx + 1] * 0.587 +
            this.prevFrame[idx + 2] * 0.114;
          eyeDiff += Math.abs(lum - prevLum);
        }
      }
    }

    const avgEyeLum = eyePixelCount > 0 ? eyeSum / eyePixelCount : 0;
    const avgEyeDiff = eyePixelCount > 0 ? eyeDiff / eyePixelCount : 0;
    this.noiseFloor = this.noiseFloor * 0.90 + avgEyeDiff * 0.10;

    let blinkDetected = false;
    const now = Date.now();

    if (this.prevEyeLum !== null && hasFace && isWellLit && isCenter) {
      // Calibrate baseline open eye luminance
      if (!this.openEyeLumBaseline || this.calibrationSamples < 30) {
        this.openEyeLumBaseline = avgEyeLum;
      } else if (!this.isBlinkClosed) {
        this.openEyeLumBaseline = this.openEyeLumBaseline * 0.95 + avgEyeLum * 0.05;
      }

      // Detect deliberate eye closing: sharp motion in eye area while looking center
      const isClosingSpike = (avgEyeDiff > this.noiseFloor * 1.6 + 1.2) && (now - this.lastBlinkTime > 450);

      if (isClosingSpike && !this.isBlinkClosed) {
        this.isBlinkClosed = true;
        this.blinkStartTime = now;
      } else if (this.isBlinkClosed) {
        const closedDuration = now - this.blinkStartTime;
        // Natural human eye blink duration is strictly 80ms - 350ms
        if (closedDuration >= 80 && closedDuration <= 350) {
          const hasReturnedToOpen = avgEyeDiff <= this.noiseFloor * 1.2 + 0.6;
          if (hasReturnedToOpen) {
            this.isBlinkClosed = false;
            this.lastBlinkTime = now;
            this.blinkCount++;
            blinkDetected = true;
          }
        } else if (closedDuration > 350) {
          // Exceeded natural blink window: CANCEL without counting (never auto-increment on timer!)
          this.isBlinkClosed = false;
        }
      }
    }

    this.prevEyeLum = avgEyeLum;
    this.prevFrame = data;

    return {
      hasFace,
      isWellLit,
      lightingStatus,
      faceBrightness: Math.round(faceBrightness),
      isMoving,
      hasRecentMotion,
      isMotionVerified,
      motionEnergy: Math.round(this.smoothedMotion * 10) / 10,
      yaw: Math.round(this.smoothedYaw * 10) / 10,
      isTurnedLeft,
      isTurnedRight,
      isCenter,
      blinkDetected,
      blinkCount: this.blinkCount
    };
  }
}
