import { X, Wifi, UserCheck, RotateCcw } from 'lucide-react';
import { TRANSLATIONS } from '../utils/i18n';

const AGE_GROUPS = ['young', 'adult', 'senior'];
const PROFICIENCIES = ['beginner', 'standard', 'advanced'];

const UserProfileModal = ({
  isOpen,
  profile,
  deviceIp,
  ipStatus,
  onUpdateProfile,
  onApplyAgePreset,
  onClose,
}) => {
  if (!isOpen || !profile) return null;

  const lang = profile.language === 'th' ? 'th' : 'en';
  const t = TRANSLATIONS[lang];

  return (
    <div className="fixed inset-0 z-[10040] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-3xl z-10">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-6 h-6 text-blue-600" />
            <h2 className="text-xl font-bold text-gray-900">{t.profile.title}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* IP Linkage Banner */}
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-blue-700 flex items-center gap-1.5">
                <Wifi className="w-4 h-4" />
                {t.profile.ipLabel}
              </span>
              <span className="font-mono text-sm font-bold text-blue-900 bg-white px-2.5 py-0.5 rounded-lg border border-blue-200">
                {ipStatus === 'detecting' ? t.profile.ipDetecting : deviceIp}
              </span>
            </div>
            <p className="text-xs text-blue-700">{t.profile.linkedNotice}</p>
          </div>

          {/* Display Name & Language */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                {t.profile.displayName}
              </label>
              <input
                type="text"
                value={profile.displayName || ''}
                onChange={(e) => onUpdateProfile({ displayName: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                {t.profile.language}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {['en', 'th'].map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onUpdateProfile({ language: code })}
                    className={`py-2 rounded-xl text-sm font-bold border transition-colors ${
                      lang === code
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                    }`}
                  >
                    {code === 'en' ? 'English' : 'ไทย'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Age Group Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-gray-600 uppercase">
                {t.profile.ageGroup}
              </label>
              <button
                type="button"
                onClick={() => onApplyAgePreset(profile.ageGroup)}
                className="text-xs text-blue-600 hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t.profile.resetProfile}
              </button>
            </div>
            <div className="space-y-2">
              {AGE_GROUPS.map((group) => {
                const selected = profile.ageGroup === group;
                return (
                  <button
                    key={group}
                    type="button"
                    onClick={() => onApplyAgePreset(group)}
                    className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all ${
                      selected
                        ? group === 'senior'
                          ? 'border-emerald-600 bg-emerald-50'
                          : 'border-blue-600 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="font-bold text-gray-900 text-sm">
                      {t.profile.ageGroups[group]}
                    </div>
                    <div className="text-xs text-gray-600 mt-0.5">
                      {t.profile.ageDescriptions[group]}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Proficiency */}
          <div>
            <label className="block text-xs font-bold text-gray-600 uppercase mb-1.5">
              {t.profile.proficiency}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PROFICIENCIES.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => onUpdateProfile({ proficiency: level })}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-colors ${
                    profile.proficiency === level
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {t.profile.proficiencies[level]}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Alert Settings */}
          <div className="space-y-3 bg-gray-50 p-4 rounded-2xl border border-gray-200">
            <div>
              <div className="flex justify-between text-xs font-bold text-gray-700 mb-1">
                <span>{t.profile.alertRadius}</span>
                <span>{profile.alertRadius} m</span>
              </div>
              <input
                type="range"
                min={80}
                max={300}
                step={10}
                value={profile.alertRadius || 100}
                onChange={(e) => onUpdateProfile({ alertRadius: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm font-medium text-gray-800">{t.profile.voiceAlerts}</span>
              <input
                type="checkbox"
                checked={!!profile.voiceEnabled}
                onChange={(e) => onUpdateProfile({ voiceEnabled: e.target.checked })}
                className="w-5 h-5 accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-sm font-medium text-gray-800">
                {t.profile.autoHospitalSos}
              </span>
              <input
                type="checkbox"
                checked={!!profile.autoHospitalSos}
                onChange={(e) => onUpdateProfile({ autoHospitalSos: e.target.checked })}
                className="w-5 h-5 accent-red-600"
              />
            </label>
          </div>

          {/* Emergency Contact & Medical Notes */}
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                {t.profile.emergencyContact}
              </label>
              <input
                type="text"
                placeholder="e.g. Somchai 081-234-5678"
                value={profile.emergencyContact || ''}
                onChange={(e) => onUpdateProfile({ emergencyContact: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-600 uppercase mb-1">
                {t.profile.medicalNotes}
              </label>
              <input
                type="text"
                placeholder="e.g. Blood Type O, Diabetes"
                value={profile.medicalNotes || ''}
                onChange={(e) => onUpdateProfile({ medicalNotes: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-2xl shadow-md transition-colors"
          >
            {t.profile.saveClose}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserProfileModal;
