import { calculateDistanceKm } from "../utils/distance.js";
import { encodeGeohash, sanitizeCoordinates } from "../utils/geohash.js";

const LOCATION_CACHE_KEY = "vaultdeck_cached_location_v1";
const SIGNIFICANT_MOVEMENT_KM = 1.0;

// Default fallback coordinates (Bhubaneswar, truncated to 3 decimals)
// Used only if no cached location exists and browser/OS geolocation is unavailable or denied.
const DEFAULT_FALLBACK_COORDS = { lat: 20.296, lng: 85.825, city: "Bhubaneswar" };

export function getDefaultFallbackLocation() {
  const { lat, lng } = sanitizeCoordinates(
    DEFAULT_FALLBACK_COORDS.lat,
    DEFAULT_FALLBACK_COORDS.lng
  );
  return {
    lat,
    lng,
    geohash: encodeGeohash(lat, lng, 5),
    city: DEFAULT_FALLBACK_COORDS.city,
    updatedAt: null,
    syncedAt: null,
    source: "fallback",
  };
}

/**
 * Synchronously read the current user's last known truncated coordinates
 * so distances render immediately on app launch.
 */
export function getCachedLocation() {
  if (typeof window === "undefined" || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(LOCATION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.lat !== "number" || typeof parsed?.lng !== "number") {
      return null;
    }
    const { lat, lng } = sanitizeCoordinates(parsed.lat, parsed.lng);
    const geohash = parsed.geohash || encodeGeohash(lat, lng, 5);
    return {
      lat,
      lng,
      geohash,
      city: parsed.city || "",
      updatedAt: parsed.updatedAt || null,
      syncedAt: parsed.syncedAt || null,
      source: parsed.source || "cache",
    };
  } catch {
    return null;
  }
}

export function saveCachedLocation(location) {
  const { lat, lng } = sanitizeCoordinates(location.lat, location.lng);
  const record = {
    lat,
    lng,
    geohash: encodeGeohash(lat, lng, 5),
    city: location.city ?? "",
    updatedAt: location.updatedAt ?? Date.now(),
    syncedAt: location.syncedAt ?? null,
    source: location.source ?? "device",
  };

  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(LOCATION_CACHE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota errors
    }
  }
  return record;
}

export function hasMovedSignificantly(prevLocation, nextLocation, thresholdKm = SIGNIFICANT_MOVEMENT_KM) {
  if (!prevLocation || prevLocation.lat == null || prevLocation.lng == null) {
    return true;
  }
  const movedKm = calculateDistanceKm(
    prevLocation.lat,
    prevLocation.lng,
    nextLocation.lat,
    nextLocation.lng
  );
  return movedKm == null || movedKm > thresholdKm;
}

/**
 * Capture coarse, battery-efficient location once (no continuous GPS watchPosition).
 * Coordinates are immediately truncated to 3 decimal places (~110m precision).
 */
export function captureCoarseLocation({ timeoutMs = 10000, maximumAgeMs = 300000 } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Geolocation API is unavailable"));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        try {
          const { lat, lng } = sanitizeCoordinates(
            position.coords.latitude,
            position.coords.longitude
          );
          resolve({
            lat,
            lng,
            geohash: encodeGeohash(lat, lng, 5),
            updatedAt: Date.now(),
            source: "device",
          });
        } catch (err) {
          reject(err);
        }
      },
      (err) => {
        reject(new Error(err?.message || "Unable to acquire coarse location"));
      },
      {
        enableHighAccuracy: false, // Coarse cell/Wi-Fi location for battery efficiency & privacy
        maximumAge: maximumAgeMs,
        timeout: timeoutMs,
      }
    );
  });
}

export async function syncLocationToServer(userId, location) {
  if (!userId || !location) return null;
  const { lat, lng } = sanitizeCoordinates(location.lat, location.lng);

  const response = await fetch(`/api/users/${encodeURIComponent(userId)}/location`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      lat,
      lng,
      city: location.city || undefined,
    }),
  });

  if (!response.ok) {
    throw new Error(`Location sync failed (${response.status})`);
  }
  return response.json();
}

/**
 * Privacy-first lifecycle location check:
 * Called only on app open or foreground resume (not continuous polling).
 * Only persists/syncs when no prior synced location exists or movement exceeds 1 km.
 */
export async function refreshLocationOnOpenOrMovement({
  userId,
  thresholdKm = SIGNIFICANT_MOVEMENT_KM,
  syncServer = true,
} = {}) {
  const cached = getCachedLocation();

  try {
    const fresh = await captureCoarseLocation();
    const moved = hasMovedSignificantly(cached, fresh, thresholdKm);

    if (!moved && cached?.syncedAt) {
      return { location: cached, updated: false };
    }

    const nextCity = moved ? "" : cached?.city || "";
    let saved = saveCachedLocation({
      ...fresh,
      city: nextCity,
      syncedAt: cached?.syncedAt || null,
    });

    if (syncServer && userId) {
      try {
        const serverRecord = await syncLocationToServer(userId, saved);
        saved = saveCachedLocation({
          ...saved,
          lat: serverRecord.lat,
          lng: serverRecord.lng,
          geohash: serverRecord.geohash,
          city: serverRecord.city || saved.city,
          syncedAt: Date.now(),
        });
      } catch {
        // Keep local cache even if offline; will sync on next open/movement
      }
    }

    return { location: saved, updated: true };
  } catch {
    if (cached) {
      return { location: cached, updated: false };
    }
    const fallback = saveCachedLocation(getDefaultFallbackLocation());
    return { location: fallback, updated: false };
  }
}
