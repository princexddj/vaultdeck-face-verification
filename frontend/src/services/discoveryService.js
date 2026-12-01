import { calculateDistanceKm, formatDistanceLabel } from "../utils/distance.js";

/**
 * Query nearby candidate profiles using zero-cost server geohash prefix matching,
 * then perform all distance math & privacy formatting locally on the client.
 */
export async function fetchNearbyProfiles({
  userId,
  geohash,
  lat,
  lng,
  maxDistanceKm,
  limit = 50,
} = {}) {
  const params = new URLSearchParams();
  if (userId) params.set("user_id", userId);
  if (geohash) params.set("geohash", geohash);
  if (geohash == null && lat != null && lng != null) {
    params.set("lat", String(lat));
    params.set("lng", String(lng));
  }
  if (maxDistanceKm != null) params.set("max_distance_km", String(maxDistanceKm));
  params.set("limit", String(limit));

  const res = await fetch(`/api/users/nearby?${params.toString()}`);
  if (!res.ok) {
    throw new Error(`Nearby discovery failed (${res.status})`);
  }
  return res.json();
}

/**
 * Compute exact client-side distances via Equirectangular approximation,
 * filter by maxDistanceKm, sort closest-first, and omit raw coordinates from UI cards.
 */
export function prepareNearbyDeckCards(profiles, currentLocation, maxDistanceKm = null) {
  if (!Array.isArray(profiles)) return [];

  const hasCurrentCoords =
    currentLocation &&
    typeof currentLocation.lat === "number" &&
    typeof currentLocation.lng === "number";

  const cards = [];
  for (const profile of profiles) {
    const distanceKm = hasCurrentCoords
      ? calculateDistanceKm(
          currentLocation.lat,
          currentLocation.lng,
          profile.lat,
          profile.lng
        )
      : null;

    if (
      maxDistanceKm != null &&
      distanceKm != null &&
      distanceKm > maxDistanceKm
    ) {
      continue;
    }

    // Omit raw lat/lng/geohash from the UI card model so they are never displayed
    const { lat: _lat, lng: _lng, geohash: _geohash, ...safeProfile } = profile;
    cards.push({
      ...safeProfile,
      distanceKm,
      distanceLabel: formatDistanceLabel(distanceKm),
    });
  }

  cards.sort((a, b) => {
    if (a.distanceKm == null && b.distanceKm == null) return 0;
    if (a.distanceKm == null) return 1;
    if (b.distanceKm == null) return -1;
    return a.distanceKm - b.distanceKm;
  });

  return cards;
}
