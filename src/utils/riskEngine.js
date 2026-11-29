import { calculateDistance, calculateBearing, angleDifference } from './geometry.js';

const SEVERITY_WEIGHT = {
  low: 0.7,
  medium: 1.0,
  high: 1.25,
  critical: 1.5,
};

/**
 * Evaluates real-time travel risk on-device using GPS speed/heading deltas,
 * hazard proximity + severity, approach trajectory, sudden deceleration anomalies,
 * and route hazard lookahead.
 */
export const evaluateRisk = ({
  userLocation,
  locationHistory = [],
  hazards = [],
  routeCoords = [],
  alertRadius = 100,
}) => {
  if (!userLocation) {
    return {
      score: 0,
      level: 'LOW',
      reasons: [{ key: 'safe', vars: {} }],
      nearestHazard: null,
      nearestDistance: Infinity,
      routeHazardCount: 0,
      suddenStopDetected: false,
      speedKmh: 0,
      isApproachingHazard: false,
    };
  }

  // Determine current speed (m/s) and heading from GPS or recent samples
  let speedMs = typeof userLocation.speed === 'number' && userLocation.speed >= 0
    ? userLocation.speed
    : 0;
  let heading = typeof userLocation.heading === 'number' && !Number.isNaN(userLocation.heading)
    ? userLocation.heading
    : null;

  if (locationHistory.length >= 2) {
    const prev = locationHistory[locationHistory.length - 2];
    const curr = locationHistory[locationHistory.length - 1];
    const dt = Math.max((curr.timestamp - prev.timestamp) / 1000, 0.5);
    const dist = calculateDistance(prev, curr);
    if (!userLocation.speed && dist > 1) {
      speedMs = dist / dt;
    }
    if (heading == null && dist > 3) {
      heading = calculateBearing(prev, curr);
    }
  }

  const speedKmh = Math.round(speedMs * 3.6);
  const scanRadius = Math.max(alertRadius * 2.2, 220);

  let nearestHazard = null;
  let nearestDistance = Infinity;
  let proximityScore = 0;
  let isApproachingHazard = false;

  hazards.forEach((hazard) => {
    const distance = calculateDistance(userLocation, hazard.position);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestHazard = hazard;
    }

    if (distance <= scanRadius) {
      const weight = SEVERITY_WEIGHT[hazard.severity || 'high'] || 1.0;
      const ratio = 1 - distance / scanRadius; // 0..1
      let hazardPoints = ratio * 55 * weight;

      if (distance <= alertRadius) {
        hazardPoints += 20 * weight;
      }

      if (heading != null && speedKmh >= 5) {
        const bearingToHazard = calculateBearing(userLocation, hazard.position);
        const angularDiff = angleDifference(heading, bearingToHazard);
        if (angularDiff <= 45) {
          isApproachingHazard = true;
          hazardPoints += 18;
        }
      }

      proximityScore = Math.max(proximityScore, hazardPoints);
    }
  });

  // Detect sudden deceleration / possible collision from recent speed samples
  let suddenStopDetected = false;
  if (locationHistory.length >= 2) {
    const recentPeakMs = locationHistory
      .slice(0, -1)
      .reduce((max, item) => Math.max(max, item.speedMs || 0), 0);
    const prevSample = locationHistory[locationHistory.length - 2];
    const dtFromPrev = (userLocation.timestamp - (prevSample.timestamp || userLocation.timestamp)) / 1000;

    // Moving >= 30 km/h (8.33 m/s) and suddenly dropping >= 70% within 8 seconds
    if (recentPeakMs >= 8.33 && speedMs <= recentPeakMs * 0.3 && dtFromPrev <= 8) {
      suddenStopDetected = true;
    }
  }

  // Count how many hazards lie within alertRadius of the planned route
  let routeHazardCount = 0;
  if (routeCoords.length > 0 && hazards.length > 0) {
    const step = Math.max(1, Math.floor(routeCoords.length / 60));
    const sampledRoute = routeCoords.filter((_, idx) => idx % step === 0);

    hazards.forEach((hazard) => {
      const hitsRoute = sampledRoute.some(
        ([lat, lng]) => calculateDistance({ lat, lng }, hazard.position) <= Math.max(alertRadius, 120)
      );
      if (hitsRoute) routeHazardCount += 1;
    });
  }

  let totalScore = proximityScore;
  const reasons = [];

  if (nearestHazard && nearestDistance <= scanRadius) {
    reasons.push({
      key: 'proximity',
      vars: { name: nearestHazard.name, distance: Math.round(nearestDistance) },
    });
  }

  if (isApproachingHazard && nearestHazard) {
    reasons.push({
      key: 'approaching',
      vars: { name: nearestHazard.name },
    });
  }

  if (speedKmh >= 45 && nearestDistance <= scanRadius) {
    totalScore += 15;
    reasons.push({
      key: 'highSpeedNearHazard',
      vars: { speed: speedKmh },
    });
  }

  if (routeHazardCount > 0) {
    totalScore += Math.min(routeHazardCount * 6, 15);
    reasons.push({
      key: 'routeHazard',
      vars: { count: routeHazardCount },
    });
  }

  if (suddenStopDetected) {
    totalScore = Math.max(totalScore + 45, 90);
    reasons.unshift({ key: 'suddenStop', vars: {} });
  }

  const score = Math.min(100, Math.round(totalScore));
  let level = 'LOW';
  if (score >= 80 || suddenStopDetected) level = 'CRITICAL';
  else if (score >= 55) level = 'HIGH';
  else if (score >= 28) level = 'MODERATE';

  if (reasons.length === 0) {
    reasons.push({ key: 'safe', vars: {} });
  }

  return {
    score,
    level,
    reasons,
    nearestHazard,
    nearestDistance,
    routeHazardCount,
    suddenStopDetected,
    speedKmh,
    isApproachingHazard,
  };
};
