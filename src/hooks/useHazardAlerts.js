import { useEffect, useRef, useMemo, useCallback } from 'react';
import { calculateDistance } from '../utils/geometry';
import { evaluateRisk } from '../utils/riskEngine';
import { TRANSLATIONS, formatText } from '../utils/i18n';

const ALERT_COOLDOWN = 10000; // 10 seconds voice alert cooldown per hazard
const AI_AUTO_SOS_COOLDOWN = 30000; // 30 seconds before AI can re-trigger automatic SOS

export const useHazardAlerts = ({
  userLocation,
  locationHistory = [],
  hazards = [],
  routeCoords = [],
  profile,
  onAutoEmergency,
}) => {
  const lastAlertTime = useRef({});
  const lastAutoSosTime = useRef(0);

  const language = profile?.language === 'th' ? 'th' : 'en';
  const alertRadius = profile?.alertRadius || 100;
  const voiceEnabled = profile?.voiceEnabled ?? true;
  const isSenior = profile?.ageGroup === 'senior';
  const t = TRANSLATIONS[language];

  const riskEvaluation = useMemo(
    () =>
      evaluateRisk({
        userLocation,
        locationHistory,
        hazards,
        routeCoords,
        alertRadius,
      }),
    [userLocation, locationHistory, hazards, routeCoords, alertRadius]
  );

  const closestHazardInfo = useMemo(() => {
    if (!userLocation || !hazards?.length) return null;
    let closestHazard = null;
    let minDistance = Infinity;

    hazards.forEach((hazard) => {
      const distance = calculateDistance(userLocation, hazard.position);
      if (distance <= alertRadius && distance < minDistance) {
        minDistance = distance;
        closestHazard = hazard;
      }
    });

    return closestHazard ? { hazard: closestHazard, distance: minDistance } : null;
  }, [userLocation, hazards, alertRadius]);

  const activeAlert = useMemo(() => {
    if (!userLocation) return null;

    if (closestHazardInfo) {
      return {
        type: 'hazard',
        title: t.hazardWarning,
        message: formatText(t.approachingHazard, {
          name: closestHazardInfo.hazard.name,
          distance: closestHazardInfo.distance.toFixed(1),
        }),
        riskScore: riskEvaluation.score,
        level: riskEvaluation.level,
      };
    }

    if (riskEvaluation.level === 'HIGH' || riskEvaluation.level === 'CRITICAL') {
      const primaryReason = riskEvaluation.reasons[0];
      const reasonText = formatText(t.riskReasons[primaryReason.key], primaryReason.vars);
      return {
        type: 'ai',
        title: t.aiRiskWarning,
        message: formatText(t.highRiskAhead, { reason: reasonText }),
        riskScore: riskEvaluation.score,
        level: riskEvaluation.level,
      };
    }

    return null;
  }, [userLocation, closestHazardInfo, riskEvaluation, t]);

  const speakMessage = useCallback(
    (text) => {
      if (!voiceEnabled || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = isSenior ? 0.9 : 1.0;
        utterance.lang = language === 'th' ? 'th-TH' : 'en-US';
        window.speechSynthesis.speak(utterance);
      }, 50);
    },
    [voiceEnabled, isSenior, language]
  );

  useEffect(() => {
    if (!userLocation || !hazards) return;
    const now = Date.now();

    hazards.forEach((hazard) => {
      const distance = calculateDistance(userLocation, hazard.position);
      if (distance <= alertRadius) {
        if (!lastAlertTime.current[hazard.id] || now - lastAlertTime.current[hazard.id] > ALERT_COOLDOWN) {
          const msg =
            language === 'th'
              ? `คำเตือน กำลังเข้าใกล้จุดอันตราย ${hazard.name} ระยะ ${Math.round(distance)} เมตร`
              : `Warning. Approaching hazard: ${hazard.name}. Distance ${Math.round(distance)} meters.`;
          speakMessage(msg);
          lastAlertTime.current[hazard.id] = now;
        }
      }
    });

    if (!closestHazardInfo && (riskEvaluation.level === 'HIGH' || riskEvaluation.level === 'CRITICAL')) {
      const primaryReason = riskEvaluation.reasons[0];
      const reasonText = formatText(t.riskReasons[primaryReason.key], primaryReason.vars);
      if (!lastAlertTime.current['ai-risk'] || now - lastAlertTime.current['ai-risk'] > ALERT_COOLDOWN) {
        speakMessage(`${t.aiRiskWarning}. ${reasonText}`);
        lastAlertTime.current['ai-risk'] = now;
      }
    }

    if (
      riskEvaluation.suddenStopDetected &&
      profile?.autoHospitalSos &&
      onAutoEmergency &&
      now - lastAutoSosTime.current > AI_AUTO_SOS_COOLDOWN
    ) {
      lastAutoSosTime.current = now;
      onAutoEmergency('ai_crash', riskEvaluation);
    }
  }, [
    userLocation,
    hazards,
    alertRadius,
    closestHazardInfo,
    riskEvaluation,
    language,
    profile?.autoHospitalSos,
    onAutoEmergency,
    speakMessage,
    t.aiRiskWarning,
    t.riskReasons,
  ]);

  return { activeAlert, riskEvaluation };
};
