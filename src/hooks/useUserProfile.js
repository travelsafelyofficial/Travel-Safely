import { useState, useEffect, useCallback, useRef } from 'react';

const PROFILES_STORAGE_KEY = 'travel-safely-ip-profiles';
const DEVICE_ID_STORAGE_KEY = 'travel-safely-device-id';

export const AGE_PRESETS = {
  young: {
    ageGroup: 'young',
    proficiency: 'beginner',
    alertRadius: 160,
    voiceEnabled: true,
    autoHospitalSos: true,
    simplifiedUi: false,
  },
  adult: {
    ageGroup: 'adult',
    proficiency: 'standard',
    alertRadius: 100,
    voiceEnabled: true,
    autoHospitalSos: true,
    simplifiedUi: false,
  },
  senior: {
    ageGroup: 'senior',
    proficiency: 'beginner',
    alertRadius: 180,
    voiceEnabled: true,
    autoHospitalSos: true,
    simplifiedUi: true,
  },
};

const getOrCreateFallbackId = () => {
  const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
  if (existing) return existing;
  const generated = `local-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
  return generated;
};

const loadStoredProfiles = () => {
  try {
    const raw = localStorage.getItem(PROFILES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const createDefaultProfile = (ip) => ({
  ip,
  displayName: 'Traveler',
  language: 'en',
  emergencyContact: '',
  medicalNotes: '',
  updatedAt: new Date().toISOString(),
  ...AGE_PRESETS.adult,
});

/**
 * Links customizable user settings (age mode, proficiency, language, alert prefs)
 * to the device's detected public IP address with offline fallback.
 */
export const useUserProfile = () => {
  const [ipStatus, setIpStatus] = useState('detecting'); // detecting | online | fallback
  const [deviceIp, setDeviceIp] = useState(() => getOrCreateFallbackId());
  const fallbackIpRef = useRef(deviceIp);
  const [allProfiles, setAllProfiles] = useState(() => loadStoredProfiles());

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    const ensureProfileForIp = (ip) => {
      setAllProfiles((prev) => {
        if (prev[ip]) return prev;
        const next = { ...prev, [ip]: createDefaultProfile(ip) };
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    };

    fetch('https://api.ipify.org?format=json', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('ipify failed'))))
      .then((data) => {
        if (!active || !data?.ip) return;
        clearTimeout(timer);
        setDeviceIp(data.ip);
        setIpStatus('online');
        ensureProfileForIp(data.ip);
      })
      .catch(() => {
        if (!active) return;
        clearTimeout(timer);
        setIpStatus('fallback');
        ensureProfileForIp(fallbackIpRef.current);
      });

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const currentProfile = allProfiles[deviceIp] || createDefaultProfile(deviceIp);

  const updateProfile = useCallback(
    (patch) => {
      setAllProfiles((prev) => {
        const base = prev[deviceIp] || createDefaultProfile(deviceIp);
        const updated = {
          ...base,
          ...patch,
          ip: deviceIp,
          updatedAt: new Date().toISOString(),
        };
        const next = { ...prev, [deviceIp]: updated };
        localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    [deviceIp]
  );

  const applyAgePreset = useCallback(
    (ageGroup) => {
      const preset = AGE_PRESETS[ageGroup] || AGE_PRESETS.adult;
      updateProfile(preset);
    },
    [updateProfile]
  );

  const toggleLanguage = useCallback(() => {
    updateProfile({ language: currentProfile.language === 'th' ? 'en' : 'th' });
  }, [currentProfile.language, updateProfile]);

  return {
    profile: currentProfile,
    deviceIp,
    ipStatus,
    allProfiles: Object.values(allProfiles),
    updateProfile,
    applyAgePreset,
    toggleLanguage,
  };
};
