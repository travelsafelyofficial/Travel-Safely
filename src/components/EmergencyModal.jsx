import { useEffect, useState, useRef, useCallback } from 'react';
import {
  AlertTriangle,
  Ambulance,
  Car,
  HeartPulse,
  Phone,
  ShieldAlert,
  UserX,
  X,
  Navigation,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import { TRANSLATIONS, formatText } from '../utils/i18n';
import { findNearestHospitals, createDispatchRecord, formatDistance } from '../utils/hospitalLookup';

const COUNTDOWN_SECONDS = 5;

const ALERT_TYPE_META = [
  { id: 'accident', icon: Car, color: 'bg-red-600 hover:bg-red-700' },
  { id: 'medical', icon: HeartPulse, color: 'bg-rose-600 hover:bg-rose-700' },
  { id: 'hazard', icon: ShieldAlert, color: 'bg-orange-600 hover:bg-orange-700' },
  { id: 'fall', icon: UserX, color: 'bg-amber-600 hover:bg-amber-700' },
];

const playCountdownBeep = (urgent = false) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = urgent ? 960 : 720;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {
    // Audio playback may be blocked prior to user interaction
  }
};

const EmergencyModal = ({
  initialStage = 'select', // 'select' | 'countdown'
  initialAlertType = null,
  autoTriggered = false,
  userLocation,
  riskEvaluation,
  profile,
  language = 'en',
  onClose,
  onDispatchComplete,
}) => {
  const [stage, setStage] = useState(initialStage);
  const [alertType, setAlertType] = useState(initialAlertType);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [dispatchedRecord, setDispatchedRecord] = useState(null);
  const [nearbyHospitals, setNearbyHospitals] = useState([]);
  const dispatchingRef = useRef(false);

  const t = TRANSLATIONS[language === 'th' ? 'th' : 'en'];
  const isSenior = profile?.ageGroup === 'senior';

  const executeDispatch = useCallback(async () => {
    if (dispatchingRef.current) return;
    dispatchingRef.current = true;
    setStage('sending');

    const hospitals = await findNearestHospitals(userLocation, 3);
    const primary = hospitals[0] || null;
    const record = createDispatchRecord({
      alertType: alertType || 'medical',
      location: userLocation,
      hospital: primary,
      riskEvaluation,
      profile,
      autoTriggered,
    });

    setNearbyHospitals(hospitals);
    setDispatchedRecord(record);
    setStage('sent');
    onDispatchComplete?.(record);
  }, [alertType, autoTriggered, onDispatchComplete, profile, riskEvaluation, userLocation]);

  // 5-second cancellation countdown
  useEffect(() => {
    if (stage !== 'countdown') return;

    playCountdownBeep(true);

    const timer = setTimeout(() => {
      if (secondsLeft <= 1) {
        setSecondsLeft(0);
        executeDispatch();
      } else {
        setSecondsLeft((prev) => prev - 1);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [stage, secondsLeft, executeDispatch]);

  const handleSelectType = (typeId) => {
    setAlertType(typeId);
    setSecondsLeft(COUNTDOWN_SECONDS);
    setStage('countdown');
  };

  const progressPercent = ((COUNTDOWN_SECONDS - secondsLeft) / COUNTDOWN_SECONDS) * 100;

  return (
    <div className="fixed inset-0 z-[10050] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border-2 border-red-200">
        {/* Top bar */}
        <div className="bg-red-600 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Ambulance className="w-6 h-6" />
            <h2 className={`font-bold ${isSenior ? 'text-xl' : 'text-lg'}`}>
              {stage === 'select'
                ? t.emergency.selectTitle
                : stage === 'countdown'
                ? t.emergency.countdownTitle
                : stage === 'sending'
                ? t.emergency.locatingHospital
                : t.emergency.dispatchedTitle}
            </h2>
          </div>
          {stage !== 'sending' && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-red-700 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-5 space-y-4">
          {stage === 'select' && (
            <>
              <p className={`text-gray-600 ${isSenior ? 'text-base' : 'text-sm'}`}>
                {t.emergency.selectSubtitle}
              </p>
              <div className="grid grid-cols-1 gap-3">
                {ALERT_TYPE_META.map((item) => {
                  const TypeIcon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => handleSelectType(item.id)}
                      className={`${item.color} text-white rounded-2xl px-4 ${
                        isSenior ? 'py-5 text-lg' : 'py-3.5 text-base'
                      } font-bold flex items-center gap-3 shadow-md transition-transform active:scale-98`}
                    >
                      <TypeIcon className={isSenior ? 'w-7 h-7 shrink-0' : 'w-5 h-5 shrink-0'} />
                      <span className="text-left">{t.emergency.types[item.id]}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {stage === 'countdown' && (
            <div className="text-center space-y-4">
              {autoTriggered && (
                <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-xl p-3 text-sm font-semibold flex items-center justify-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <span>{t.emergency.autoDetectedTitle}</span>
                </div>
              )}

              <div className="inline-block px-3 py-1 rounded-full bg-red-100 text-red-700 font-semibold text-sm">
                {t.emergency.types[alertType] || t.emergency.types.medical}
              </div>

              <div className="relative mx-auto w-28 h-28 rounded-full bg-red-50 border-4 border-red-500 flex flex-col items-center justify-center">
                <span className="text-4xl font-black text-red-600">{secondsLeft}</span>
                <span className="text-xs font-semibold text-red-500">SEC</span>
              </div>

              <div className="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-1000 ease-linear"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>

              <p className={`text-gray-600 ${isSenior ? 'text-base font-medium' : 'text-sm'}`}>
                {t.emergency.countdownNote}
              </p>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  onClick={onClose}
                  className={`w-full bg-gray-900 hover:bg-black text-white font-black rounded-2xl shadow-lg transition-colors ${
                    isSenior ? 'py-5 text-xl' : 'py-4 text-lg'
                  }`}
                >
                  {t.emergency.cancelAlert}
                </button>
                <button
                  onClick={executeDispatch}
                  className="w-full bg-red-100 hover:bg-red-200 text-red-700 font-semibold py-2.5 rounded-xl text-sm"
                >
                  {t.emergency.sendNow}
                </button>
              </div>
            </div>
          )}

          {stage === 'sending' && (
            <div className="py-10 flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-12 h-12 text-red-600 animate-spin" />
              <p className="text-gray-700 font-medium">{t.emergency.locatingHospital}</p>
            </div>
          )}

          {stage === 'sent' && dispatchedRecord && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 bg-green-50 border border-green-200 text-green-800 p-3.5 rounded-2xl">
                <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" />
                <div>
                  <div className="font-bold text-sm">{dispatchedRecord.id}</div>
                  <div className="text-xs text-green-700">
                    {t.emergency.types[dispatchedRecord.alertType]}
                  </div>
                </div>
              </div>

              {!userLocation && (
                <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded-lg">
                  {t.emergency.noGpsWarning}
                </p>
              )}

              {dispatchedRecord.hospital && (
                <div className="border border-gray-200 rounded-2xl p-4 space-y-2 bg-gray-50">
                  <div className="text-xs uppercase font-bold text-gray-500">
                    {t.emergency.nearestHospital}
                  </div>
                  <div className="font-bold text-gray-900 text-lg">
                    {dispatchedRecord.hospital.name}
                  </div>
                  <div className="text-sm text-gray-600">
                    {formatText(t.emergency.distanceAway, {
                      distance: formatDistance(dispatchedRecord.hospital.distanceMeters),
                    })}
                  </div>
                  {nearbyHospitals.length > 1 && (
                    <div className="text-xs text-gray-500 pt-1">
                      Also nearby: {nearbyHospitals.slice(1).map((h) => h.name).join(', ')}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <a
                  href="tel:1669"
                  className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-sm shadow"
                >
                  <Phone className="w-4 h-4" />
                  {t.emergency.callEmergency}
                </a>
                {dispatchedRecord.hospital?.lat && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${dispatchedRecord.hospital.lat},${dispatchedRecord.hospital.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-sm shadow"
                  >
                    <Navigation className="w-4 h-4" />
                    {t.emergency.openDirections}
                  </a>
                )}
              </div>

              {dispatchedRecord.hospital?.phone && dispatchedRecord.hospital.phone !== '1669' && (
                <a
                  href={`tel:${dispatchedRecord.hospital.phone}`}
                  className="w-full border border-red-200 text-red-700 hover:bg-red-50 font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-sm"
                >
                  <Phone className="w-4 h-4" />
                  {t.emergency.callHospital}: {dispatchedRecord.hospital.phone}
                </a>
              )}

              <div className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-1">
                <div className="font-semibold text-gray-700">{t.emergency.dispatchPayload}</div>
                <div>
                  GPS:{' '}
                  {dispatchedRecord.location
                    ? `${dispatchedRecord.location.lat}, ${dispatchedRecord.location.lng}`
                    : 'N/A'}
                </div>
                <div>
                  Profile IP: {dispatchedRecord.userProfile.ip} ({dispatchedRecord.userProfile.ageGroup})
                </div>
                {dispatchedRecord.userProfile.emergencyContact && (
                  <div>Contact: {dispatchedRecord.userProfile.emergencyContact}</div>
                )}
                {dispatchedRecord.userProfile.medicalNotes && (
                  <div>Medical: {dispatchedRecord.userProfile.medicalNotes}</div>
                )}
              </div>

              <button
                onClick={onClose}
                className="w-full bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-3 rounded-xl"
              >
                {t.emergency.close}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmergencyModal;
