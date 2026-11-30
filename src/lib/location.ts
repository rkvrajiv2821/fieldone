// Live GPS capture. Never throws — resolves to null when location isn't available,
// so callers can carry on without showing an error.

export const mapsLink = (lat: number, lng: number) =>
  `https://www.google.com/maps?q=${lat},${lng}`;

const getPosition = (opts: PositionOptions) =>
  new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, opts)
  );

export async function getLiveLocationLink(): Promise<string | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  try {
    // 1st try: accurate GPS fix
    const pos = await getPosition({ enableHighAccuracy: true, timeout: 8000, maximumAge: 0 });
    return mapsLink(pos.coords.latitude, pos.coords.longitude);
  } catch (e: any) {
    if (e?.code === 1) return null; // permission denied — retrying won't help
    try {
      // 2nd try: network/cell location, a recent cached fix is fine
      const pos = await getPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 5 * 60 * 1000 });
      return mapsLink(pos.coords.latitude, pos.coords.longitude);
    } catch {
      return null;
    }
  }
}
