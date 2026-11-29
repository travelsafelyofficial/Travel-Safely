export const calculateDistance = (pos1, pos2) => {
    if (!pos1 || !pos2) return Infinity;

    const R = 6378137; // metres (WGS84)
    const φ1 = pos1.lat * Math.PI / 180;
    const φ2 = pos2.lat * Math.PI / 180;
    const Δφ = (pos2.lat - pos1.lat) * Math.PI / 180;
    const Δλ = (pos2.lng - pos1.lng) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) *
        Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
};

/**
 * Computes forward bearing in degrees [0, 360) from pos1 to pos2.
 */
export const calculateBearing = (pos1, pos2) => {
    if (!pos1 || !pos2) return null;

    const φ1 = pos1.lat * Math.PI / 180;
    const φ2 = pos2.lat * Math.PI / 180;
    const Δλ = (pos2.lng - pos1.lng) * Math.PI / 180;

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) -
        Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);

    const θ = Math.atan2(y, x);
    return ((θ * 180 / Math.PI) + 360) % 360;
};

/**
 * Smallest angular difference [0, 180] between two headings in degrees.
 */
export const angleDifference = (a, b) => {
    if (a == null || b == null) return 180;
    const diff = Math.abs(a - b) % 360;
    return diff > 180 ? 360 - diff : diff;
};
