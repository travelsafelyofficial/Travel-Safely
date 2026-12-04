import { useState, useEffect, useCallback } from 'react';
import Map from './components/Map';
import { useGeolocation } from './hooks/useGeolocation';
import { useHazardAlerts } from './hooks/useHazardAlerts';
import { useUserProfile } from './hooks/useUserProfile';
import AdminLogin from './components/Admin/Login';
import AdminDashboard from './components/Admin/Dashboard';
import EmergencyModal from './components/EmergencyModal';
import UserProfileModal from './components/UserProfileModal';
import RiskStatusCard from './components/RiskStatusCard';
import PlaceSearchBar from './components/PlaceSearchBar';
import PlaceDetailsSheet from './components/PlaceDetailsSheet';
import { TRANSLATIONS } from './utils/i18n';
import {
  Settings,
  Eye,
  EyeOff,
  MapPin,
  Ambulance,
  UserCog,
  Languages,
  AlertTriangle,
} from 'lucide-react';

// Mock Hazards for testing
const MOCK_HAZARDS = [
  { id: 1, name: 'Construction Zone', severity: 'high', position: { lat: 13.7573, lng: 100.5028 } },
];

const DISPATCH_STORAGE_KEY = 'travel-safely-dispatch-log';

function App() {
  const [isTracking, setIsTracking] = useState(true);
  const { location, locationHistory, error } = useGeolocation(isTracking);
  const [showCoords, setShowCoords] = useState(false);
  const [routeCoords, setRouteCoords] = useState([]);

  const {
    profile,
    deviceIp,
    ipStatus,
    allProfiles,
    updateProfile,
    applyAgePreset,
    toggleLanguage,
  } = useUserProfile();

  const language = profile.language === 'th' ? 'th' : 'en';
  const t = TRANSLATIONS[language];
  const isSeniorMode = profile.ageGroup === 'senior';

  // Initialize hazards from localStorage or fallback to MOCK
  const [hazards, setHazards] = useState(() => {
    const saved = localStorage.getItem('hazard-nav-data');
    return saved ? JSON.parse(saved) : MOCK_HAZARDS;
  });

  useEffect(() => {
    localStorage.setItem('hazard-nav-data', JSON.stringify(hazards));
  }, [hazards]);

  // Persistent hospital emergency dispatch log
  const [dispatchLog, setDispatchLog] = useState(() => {
    try {
      const saved = localStorage.getItem(DISPATCH_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(DISPATCH_STORAGE_KEY, JSON.stringify(dispatchLog));
  }, [dispatchLog]);

  const [masterPasscode, setMasterPasscode] = useState(() => {
    return localStorage.getItem('hazard-nav-passcode') || '0142';
  });

  const RECOVERY_CODE = '0135';

  useEffect(() => {
    localStorage.setItem('hazard-nav-passcode', masterPasscode);
  }, [masterPasscode]);

  const [emergencyModal, setEmergencyModal] = useState({
    isOpen: false,
    initialStage: 'select',
    initialAlertType: null,
    autoTriggered: false,
  });

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [destination, setDestination] = useState(null);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [routeSummary, setRouteSummary] = useState(null);
  const [view, setView] = useState('user'); // user, login, admin

  const handleAutoEmergency = useCallback((alertType) => {
    setEmergencyModal((prev) => {
      if (prev.isOpen) return prev;
      return {
        isOpen: true,
        initialStage: 'countdown',
        initialAlertType: alertType || 'ai_crash',
        autoTriggered: true,
      };
    });
  }, []);

  const { activeAlert, riskEvaluation } = useHazardAlerts({
    userLocation: location,
    locationHistory,
    hazards,
    routeCoords,
    profile,
    onAutoEmergency: handleAutoEmergency,
  });

  const handleOpenManualEmergency = () => {
    setEmergencyModal({
      isOpen: true,
      initialStage: 'select',
      initialAlertType: null,
      autoTriggered: false,
    });
  };

  const handleCloseEmergency = () => {
    setEmergencyModal((prev) => ({ ...prev, isOpen: false }));
  };

  const handleDispatchComplete = useCallback((record) => {
    setDispatchLog((prev) => [record, ...prev].slice(0, 50));
  }, []);

  const handleLogin = () => setView('admin');
  const handleLogout = () => setView('user');

  const handleMapClick = useCallback(
    (e) => {
      if (view === 'user') {
        setSelectedPlace(null);
        setDestination({ lat: e.latLng.lat(), lng: e.latLng.lng() });
      }
    },
    [view]
  );

  const handleSelectPlace = useCallback((place) => {
    setSelectedPlace(place);
    setDestination(null);
    setRouteSummary(null);
  }, []);

  const handleStartPlaceNavigation = useCallback((place) => {
    if (!place) return;
    setSelectedPlace(place);
    setDestination({ lat: place.lat, lng: place.lng, name: place.name });
  }, []);

  const handleClearNavigation = () => {
    setDestination(null);
    setRouteSummary(null);
  };
  const handleAddHazard = (hazard) => setHazards((prev) => [...prev, hazard]);
  const handleDeleteHazard = (id) => setHazards((prev) => prev.filter((h) => h.id !== id));

  if (view === 'login') {
    return (
      <AdminLogin
        onLogin={handleLogin}
        masterPasscode={masterPasscode}
        recoveryCode={RECOVERY_CODE}
        onResetPasscode={setMasterPasscode}
      />
    );
  }

  if (view === 'admin') {
    return (
      <AdminDashboard
        hazards={hazards}
        onAddHazard={handleAddHazard}
        onDeleteHazard={handleDeleteHazard}
        onLogout={handleLogout}
        currentLocation={location}
        geoError={error}
        language={language}
        dispatchLog={dispatchLog}
        onClearDispatchLog={() => setDispatchLog([])}
        ipProfiles={allProfiles}
      />
    );
  }

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden">
      {error && error !== 'Timeout expired' && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-[9999] bg-red-600/90 backdrop-blur-sm text-white px-4 py-2 rounded-lg shadow-lg text-sm font-medium">
          {error}
        </div>
      )}

      {/* Top Bar: Travel Search + Controls + Risk HUD */}
      <div className="absolute top-3 left-3 right-3 z-[1100] pointer-events-none flex flex-col gap-2">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-2">
          <div className="pointer-events-auto w-full md:max-w-lg">
            <PlaceSearchBar
              userLocation={location}
              language={language}
              isSeniorMode={isSeniorMode}
              onSelectPlace={handleSelectPlace}
            />
          </div>

          <div className="pointer-events-auto flex items-center justify-between md:justify-end gap-2 shrink-0">
            <div className="md:hidden">
              {isSeniorMode ? (
                <div className="bg-emerald-700 text-white px-3 py-1.5 rounded-xl shadow-lg border border-emerald-300 font-bold text-xs">
                  {t.seniorModeBadge}
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleLanguage}
                className={`bg-white/95 hover:bg-white text-gray-900 font-bold shadow-lg border border-gray-200 flex items-center gap-1.5 transition-colors ${
                  isSeniorMode ? 'px-4 py-3 rounded-2xl text-base' : 'px-3 py-2 rounded-xl text-xs'
                }`}
                title={t.profile.language}
              >
                <Languages className={isSeniorMode ? 'w-5 h-5' : 'w-4 h-4'} />
                <span>{language === 'th' ? 'ไทย' : 'EN'}</span>
              </button>

              <button
                onClick={() => setProfileModalOpen(true)}
                className={`bg-white/95 hover:bg-white text-gray-900 font-bold shadow-lg border border-gray-200 flex items-center gap-2 transition-colors ${
                  isSeniorMode ? 'px-4 py-3 rounded-2xl text-base' : 'px-3 py-2 rounded-xl text-xs'
                }`}
                title={t.profileSettings}
              >
                <UserCog className={isSeniorMode ? 'w-5 h-5 text-blue-600' : 'w-4 h-4 text-blue-600'} />
                <span className="hidden sm:inline">{profile.displayName}</span>
              </button>

              {isSeniorMode && (
                <button
                  onClick={() => setView('login')}
                  className="bg-gray-900/90 hover:bg-black text-white p-3 rounded-2xl shadow-lg"
                  title={t.adminAccess}
                >
                  <Settings className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Status / AI Risk HUD */}
        <div className="pointer-events-auto self-start max-w-[calc(100vw-1.5rem)]">
          {isSeniorMode ? (
            <div className="hidden md:flex bg-emerald-700 text-white px-4 py-2.5 rounded-2xl shadow-xl border-2 border-emerald-300 font-bold text-base items-center gap-2">
              <span>{t.seniorModeBadge}</span>
            </div>
          ) : (
            <RiskStatusCard riskEvaluation={riskEvaluation} language={language} />
          )}
        </div>
      </div>

      {/* Integrated Hazard & AI Risk Alert Banner */}
      {activeAlert && (
        <div
          className={`fixed left-1/2 transform -translate-x-1/2 z-[10000] w-full px-4 ${
            isSeniorMode ? 'top-20 max-w-lg' : 'top-24 sm:top-6 max-w-sm'
          }`}
        >
          <div
            className={`${
              activeAlert.type === 'ai' ? 'bg-orange-600/95 border-orange-300' : 'bg-red-600/95 border-red-300'
            } backdrop-blur-md text-white px-5 py-5 rounded-2xl shadow-2xl border-4 flex flex-col items-center text-center gap-2`}
          >
            <div className="bg-white p-3 rounded-full shadow-md">
              <AlertTriangle
                className={`${isSeniorMode ? 'w-10 h-10' : 'w-8 h-8'} ${
                  activeAlert.type === 'ai' ? 'text-orange-600' : 'text-red-600'
                }`}
              />
            </div>
            <div>
              <h3 className={`font-black tracking-tight leading-tight ${isSeniorMode ? 'text-2xl' : 'text-xl'}`}>
                {activeAlert.title}
              </h3>
              <p className={`font-semibold opacity-95 mt-1 ${isSeniorMode ? 'text-lg' : 'text-sm'}`}>
                {activeAlert.message}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Senior Simplified Mode Bottom Dock vs Standard Mode Controls */}
      {isSeniorMode ? (
        <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 z-[1000] w-[calc(100%-2rem)] max-w-md flex flex-col gap-3">
          {!selectedPlace &&
            (destination ? (
              <button
                onClick={handleClearNavigation}
                className="w-full bg-gray-900 hover:bg-black text-white py-4 px-6 rounded-2xl shadow-2xl font-black text-xl border-2 border-white"
              >
                {t.seniorNavHome}
              </button>
            ) : (
              <div className="bg-white/95 text-gray-800 text-center py-2.5 px-4 rounded-xl shadow font-bold text-base">
                {t.seniorTapMap}
              </div>
            ))}

          <button
            onClick={handleOpenManualEmergency}
            className="w-full bg-red-600 hover:bg-red-700 text-white py-5 px-6 rounded-2xl shadow-2xl font-black text-xl border-4 border-white flex items-center justify-center gap-3 active:scale-98 transition-transform"
          >
            <Ambulance className="w-8 h-8 shrink-0" />
            <span>{t.seniorHelpButton}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Standard Controls Stack */}
          <div className="absolute bottom-24 right-4 z-[1000] flex flex-col gap-3 items-end">
            {showCoords && location && (
              <div className="bg-white/90 backdrop-blur-md px-4 py-2 rounded-xl shadow-lg border border-blue-200 text-blue-800 font-mono text-xs mb-1">
                {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
              </div>
            )}

            <div className="flex flex-col gap-3">
              {/* Hospital Emergency SOS Button */}
              <button
                onClick={handleOpenManualEmergency}
                className="bg-red-600 hover:bg-red-700 text-white px-4 py-3 rounded-full shadow-xl border-2 border-white font-black flex items-center gap-2 transition-transform hover:scale-105"
                title={t.emergencyShort}
              >
                <Ambulance className="w-6 h-6" />
                <span>{t.sosButton}</span>
              </button>

              <button
                onClick={() => setShowCoords(!showCoords)}
                className={`p-3 rounded-full shadow-lg transition-all ${
                  showCoords ? 'bg-blue-600 text-white scale-110' : 'bg-white text-blue-600 hover:bg-blue-50'
                }`}
                title={t.watchGps}
              >
                <MapPin className="w-6 h-6" />
              </button>

              <button
                onClick={() => setIsTracking(!isTracking)}
                className={`p-3 rounded-full shadow-lg transition-colors text-white ${
                  isTracking ? 'bg-blue-600 hover:bg-blue-700' : 'bg-red-500 hover:bg-red-600'
                }`}
                title={isTracking ? t.stopTracking : t.startTracking}
              >
                {isTracking ? <Eye className="w-6 h-6" /> : <EyeOff className="w-6 h-6" />}
              </button>

              <button
                onClick={() => setView('login')}
                className="bg-gray-800 text-white p-3 rounded-full shadow-lg hover:bg-gray-700 transition-colors"
                title={t.adminAccess}
              >
                <Settings className="w-6 h-6" />
              </button>
            </div>
          </div>

          {destination && !selectedPlace && (
            <button
              onClick={handleClearNavigation}
              className="absolute bottom-8 left-1/2 transform -translate-x-1/2 z-[9999] bg-red-600 text-white px-8 py-4 rounded-2xl shadow-2xl hover:bg-red-700 font-black text-xl border-2 border-red-400 animate-pulse"
            >
              {t.endNavigation}
            </button>
          )}
        </>
      )}

      <PlaceDetailsSheet
        place={selectedPlace}
        isNavigating={Boolean(
          destination &&
            selectedPlace &&
            Math.abs(destination.lat - selectedPlace.lat) < 0.0001 &&
            Math.abs(destination.lng - selectedPlace.lng) < 0.0001
        )}
        routeSummary={routeSummary}
        language={language}
        isSeniorMode={isSeniorMode}
        onNavigate={handleStartPlaceNavigation}
        onEndNavigation={handleClearNavigation}
        onClose={() => setSelectedPlace(null)}
      />

      <Map
        userLocation={location}
        hazards={hazards}
        destination={destination}
        focusLocation={selectedPlace}
        alertRadius={profile.alertRadius || 100}
        onMapClick={handleMapClick}
        onRouteChange={setRouteCoords}
        onRouteSummaryChange={setRouteSummary}
      />

      {emergencyModal.isOpen && (
        <EmergencyModal
          initialStage={emergencyModal.initialStage}
          initialAlertType={emergencyModal.initialAlertType}
          autoTriggered={emergencyModal.autoTriggered}
          userLocation={location}
          riskEvaluation={riskEvaluation}
          profile={profile}
          language={language}
          onClose={handleCloseEmergency}
          onDispatchComplete={handleDispatchComplete}
        />
      )}

      <UserProfileModal
        isOpen={profileModalOpen}
        profile={profile}
        deviceIp={deviceIp}
        ipStatus={ipStatus}
        onUpdateProfile={updateProfile}
        onApplyAgePreset={applyAgePreset}
        onClose={() => setProfileModalOpen(false)}
      />
    </div>
  );
}

export default App;
