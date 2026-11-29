import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Circle, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import {
    Plus,
    Trash2,
    MapPin,
    Save,
    X,
    Navigation,
    Search,
    Loader2,
    Ambulance,
    Users,
    ShieldAlert,
} from 'lucide-react';
import { searchLocations } from '../../utils/geocoding';
import { TRANSLATIONS } from '../../utils/i18n';
import { formatDistance } from '../../utils/hospitalLookup';

// Shared Icon Logic (idempotent)
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

const DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const redHazardIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

const AutoInvalidateSize = () => {
    const map = useMap();
    useEffect(() => {
        const timer = setTimeout(() => {
            map.invalidateSize();
        }, 100);
        return () => clearTimeout(timer);
    }, [map]);
    return null;
};

const FlyToLocation = ({ lat, lng }) => {
    const map = useMap();
    useEffect(() => {
        if (lat && lng) {
            map.flyTo([lat, lng], 15);
        }
    }, [lat, lng, map]);
    return null;
};

const AddMarkerOnClick = ({ onMapClick }) => {
    useMapEvents({
        click: (e) => {
            if (onMapClick) {
                onMapClick({ latLng: { lat: () => e.latlng.lat, lng: () => e.latlng.lng } });
            }
        },
    });
    return null;
};

const userIcon = L.divIcon({
    className: 'custom-user-icon',
    html: `<div style="background-color: #4285F4; width: 15px; height: 15px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5);"></div>`,
    iconSize: [15, 15],
    iconAnchor: [7, 7]
});

const AdminDashboard = ({
    hazards,
    onAddHazard,
    onDeleteHazard,
    onLogout,
    currentLocation,
    geoError,
    language = 'en',
    dispatchLog = [],
    onClearDispatchLog,
    ipProfiles = [],
}) => {
    const [activeTab, setActiveTab] = useState('hazards'); // hazards | alerts | profiles
    const [mode, setMode] = useState('view'); // view, add_manual, add_map, add_search
    const [newHazard, setNewHazard] = useState({ name: '', lat: '', lng: '', severity: 'high' });
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const mapCenter = [13.7563, 100.5018];

    const t = TRANSLATIONS[language === 'th' ? 'th' : 'en'];

    const handleMapClick = (e) => {
        if (activeTab === 'hazards' && mode === 'add_map') {
            setNewHazard(prev => ({
                ...prev,
                lat: e.latLng.lat(),
                lng: e.latLng.lng()
            }));
        }
    };

    const handleSetCurrentLocation = () => {
        if (currentLocation) {
            setNewHazard({
                name: '',
                lat: currentLocation.lat,
                lng: currentLocation.lng,
                severity: 'high'
            });
            setMode('add_manual');
        } else {
            alert(geoError || "Waiting for GPS... Please ensure location is enabled and permissions are granted.");
        }
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery.trim()) return;
        setIsSearching(true);
        const results = await searchLocations(searchQuery);
        setSearchResults(results);
        setIsSearching(false);
    };

    const handleSelectSearchResult = (result) => {
        setNewHazard({
            name: '',
            lat: result.lat,
            lng: result.lng,
            severity: 'high'
        });
        setMode('add_manual');
        setSearchQuery('');
        setSearchResults([]);
    };

    const handleSubmit = () => {
        if (!newHazard.name || !newHazard.lat || !newHazard.lng) return;
        onAddHazard({
            id: Date.now(),
            name: newHazard.name,
            severity: newHazard.severity || 'high',
            position: { lat: parseFloat(newHazard.lat), lng: parseFloat(newHazard.lng) }
        });
        setMode('view');
        setNewHazard({ name: '', lat: '', lng: '', severity: 'high' });
    };

    return (
        <div className="relative w-full h-screen bg-gray-100 flex flex-col">
            {/* Header */}
            <header className="bg-white shadow-md px-4 py-3 flex flex-wrap justify-between items-center gap-3 z-10">
                <h1 className="text-xl font-bold bg-gradient-to-r from-red-600 to-orange-600 bg-clip-text text-transparent">
                    {t.admin.title}
                </h1>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setActiveTab('hazards')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                            activeTab === 'hazards' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                    >
                        <ShieldAlert className="w-4 h-4" />
                        {t.admin.tabs.hazards} ({hazards.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('alerts')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                            activeTab === 'alerts' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                    >
                        <Ambulance className="w-4 h-4" />
                        {t.admin.tabs.alerts} ({dispatchLog.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('profiles')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                            activeTab === 'profiles' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                    >
                        <Users className="w-4 h-4" />
                        {t.admin.tabs.profiles} ({ipProfiles.length})
                    </button>
                </div>

                <button onClick={onLogout} className="text-sm font-medium text-gray-600 hover:text-red-600">
                    {t.admin.logout}
                </button>
            </header>

            <div className="flex flex-1 overflow-hidden h-full">
                {/* Sidebar */}
                <div className="w-full md:w-1/3 md:max-w-sm bg-white border-r border-gray-200 flex flex-col shadow-lg z-10 h-full overflow-hidden">
                    {activeTab === 'hazards' && (
                        <>
                            <div className="p-4 border-b border-gray-100">
                                {mode === 'view' ? (
                                    <div className="space-y-2">
                                        <button
                                            onClick={() => setMode('add_map')}
                                            className="w-full bg-blue-100 text-blue-700 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-blue-200 transition-colors font-medium"
                                        >
                                            <MapPin className="w-5 h-5" /> Select on Map
                                        </button>
                                        <button
                                            onClick={() => {
                                                setMode('add_search');
                                                setSearchQuery('');
                                                setSearchResults([]);
                                            }}
                                            className="w-full bg-purple-100 text-purple-700 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-purple-200 transition-colors font-medium border border-purple-200"
                                        >
                                            <Search className="w-5 h-5" /> Search Location
                                        </button>
                                        <button
                                            onClick={handleSetCurrentLocation}
                                            className="w-full bg-orange-100 text-orange-700 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-orange-200 transition-colors font-medium border border-orange-200"
                                        >
                                            <Navigation className="w-5 h-5" /> Set at Current Location
                                        </button>
                                        <button
                                            onClick={() => setMode('add_manual')}
                                            className="w-full bg-gray-100 text-gray-700 py-3 rounded-xl flex items-center justify-center gap-2 hover:bg-gray-200 transition-colors font-medium"
                                        >
                                            <Plus className="w-5 h-5" /> Enter Coordinates
                                        </button>
                                    </div>
                                ) : mode === 'add_search' ? (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center">
                                            <h3 className="font-bold text-gray-800">Search Location</h3>
                                            <button onClick={() => setMode('view')} className="p-1 hover:bg-gray-100 rounded-full">
                                                <X className="w-5 h-5 text-gray-500" />
                                            </button>
                                        </div>
                                        <form onSubmit={handleSearch} className="flex gap-2">
                                            <input
                                                type="text"
                                                placeholder="City, Street, or Place..."
                                                className="flex-1 border border-gray-300 p-2 rounded-lg"
                                                value={searchQuery}
                                                onChange={e => setSearchQuery(e.target.value)}
                                            />
                                            <button
                                                type="submit"
                                                className="bg-purple-600 text-white p-2 rounded-lg hover:bg-purple-700 disabled:bg-purple-400"
                                                disabled={isSearching}
                                            >
                                                {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <Search className="w-5 h-5" />}
                                            </button>
                                        </form>

                                        <div className="max-h-60 overflow-y-auto space-y-2">
                                            {searchResults.length > 0 ? (
                                                searchResults.map(result => (
                                                    <button
                                                        key={result.id}
                                                        onClick={() => handleSelectSearchResult(result)}
                                                        className="w-full text-left p-3 text-sm hover:bg-gray-50 rounded-lg border border-transparent hover:border-purple-200 transition-all"
                                                    >
                                                        <p className="font-medium text-gray-800 line-clamp-1">{result.name}</p>
                                                        <p className="text-xs text-gray-500">{result.lat.toFixed(4)}, {result.lng.toFixed(4)}</p>
                                                    </button>
                                                ))
                                            ) : (
                                                !isSearching && searchQuery && <p className="text-center text-sm text-gray-500 py-4">No results found</p>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="flex justify-between items-center">
                                            <h3 className="font-bold text-gray-800">Add New Hazard</h3>
                                            <button onClick={() => setMode('view')} className="p-1 hover:bg-gray-100 rounded-full">
                                                <X className="w-5 h-5 text-gray-500" />
                                            </button>
                                        </div>

                                        <div className="space-y-3">
                                            <input
                                                type="text"
                                                placeholder="Hazard Name"
                                                className="w-full border border-gray-300 p-2 rounded-lg"
                                                value={newHazard.name}
                                                onChange={e => setNewHazard({ ...newHazard, name: e.target.value })}
                                            />
                                            <select
                                                value={newHazard.severity}
                                                onChange={e => setNewHazard({ ...newHazard, severity: e.target.value })}
                                                className="w-full border border-gray-300 p-2 rounded-lg text-sm"
                                            >
                                                {['low', 'medium', 'high', 'critical'].map(level => (
                                                    <option key={level} value={level}>
                                                        {t.admin.severity}: {t.admin.severities[level]}
                                                    </option>
                                                ))}
                                            </select>
                                            <div className="grid grid-cols-2 gap-2">
                                                <input
                                                    type="number"
                                                    placeholder="Lat"
                                                    className="w-full border border-gray-300 p-2 rounded-lg"
                                                    value={newHazard.lat}
                                                    onChange={e => setNewHazard({ ...newHazard, lat: e.target.value })}
                                                />
                                                <input
                                                    type="number"
                                                    placeholder="Lng"
                                                    className="w-full border border-gray-300 p-2 rounded-lg"
                                                    value={newHazard.lng}
                                                    onChange={e => setNewHazard({ ...newHazard, lng: e.target.value })}
                                                />
                                            </div>
                                            {mode === 'add_map' && (
                                                <p className="text-xs text-blue-600 bg-blue-50 p-2 rounded">
                                                    Tip: Click on the map to set location
                                                </p>
                                            )}
                                            <button
                                                onClick={handleSubmit}
                                                className="w-full bg-green-600 text-white py-2 rounded-lg font-bold hover:bg-green-700 flex items-center justify-center gap-2"
                                            >
                                                <Save className="w-4 h-4" /> Save Hazard
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                <h3 className="font-semibold text-gray-500 text-sm uppercase tracking-wider mb-2">Active Hazards</h3>
                                {hazards.map(hazard => (
                                    <div key={hazard.id} className="bg-gray-50 p-3 rounded-lg border border-gray-100 flex justify-between items-center group hover:border-red-200 hover:shadow-sm transition-all">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <p className="font-medium text-gray-800">{hazard.name}</p>
                                                <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-700">
                                                    {hazard.severity || 'high'}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500">{hazard.position.lat.toFixed(4)}, {hazard.position.lng.toFixed(4)}</p>
                                        </div>
                                        <button onClick={() => onDeleteHazard(hazard.id)} className="text-gray-400 hover:text-red-500 transition-colors p-2">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {activeTab === 'alerts' && (
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <h3 className="font-semibold text-gray-500 text-sm uppercase tracking-wider">
                                    {t.admin.tabs.alerts}
                                </h3>
                                {dispatchLog.length > 0 && (
                                    <button
                                        onClick={onClearDispatchLog}
                                        className="text-xs text-red-600 hover:underline font-medium"
                                    >
                                        {t.admin.clearLog}
                                    </button>
                                )}
                            </div>
                            {dispatchLog.length === 0 ? (
                                <p className="text-sm text-gray-500 py-8 text-center">{t.admin.noDispatches}</p>
                            ) : (
                                dispatchLog.map(item => (
                                    <div key={item.id} className="bg-red-50/60 border border-red-200 rounded-xl p-3 space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-xs text-red-700">{item.id}</span>
                                            <span className="text-[11px] text-gray-500">
                                                {new Date(item.timestamp).toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="font-semibold text-sm text-gray-900">
                                            {t.emergency.types[item.alertType] || item.alertType}
                                        </div>
                                        {item.hospital && (
                                            <div className="text-xs text-gray-700">
                                                Hospital: {item.hospital.name} ({formatDistance(item.hospital.distanceMeters)})
                                            </div>
                                        )}
                                        <div className="text-[11px] text-gray-500 flex justify-between pt-1">
                                            <span>AI Risk: {item.riskScore}/100 ({item.riskLevel})</span>
                                            <span>IP: {item.userProfile?.ip}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {activeTab === 'profiles' && (
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
                            <h3 className="font-semibold text-gray-500 text-sm uppercase tracking-wider">
                                {t.admin.tabs.profiles}
                            </h3>
                            {ipProfiles.length === 0 ? (
                                <p className="text-sm text-gray-500 py-8 text-center">{t.admin.noProfiles}</p>
                            ) : (
                                ipProfiles.map(prof => (
                                    <div key={prof.ip} className="bg-blue-50/60 border border-blue-200 rounded-xl p-3 space-y-1">
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold text-sm text-gray-900">{prof.displayName}</span>
                                            <span className="font-mono text-xs bg-white px-2 py-0.5 rounded border border-blue-200 text-blue-800">
                                                {prof.ip}
                                            </span>
                                        </div>
                                        <div className="text-xs text-gray-700">
                                            Age Group: <span className="font-semibold">{prof.ageGroup}</span> · Proficiency:{' '}
                                            <span className="font-semibold">{prof.proficiency}</span>
                                        </div>
                                        <div className="text-[11px] text-gray-500">
                                            Radius: {prof.alertRadius}m · Voice: {prof.voiceEnabled ? 'On' : 'Off'} · Lang:{' '}
                                            {prof.language?.toUpperCase()}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}
                </div>

                {/* Map View */}
                <div className="hidden md:block flex-1 bg-gray-200 h-full relative">
                    <MapContainer
                        center={mapCenter}
                        zoom={13}
                        style={{ width: '100%', height: '100%' }}
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />

                        <AddMarkerOnClick onMapClick={handleMapClick} />
                        <AutoInvalidateSize />
                        {newHazard.lat && mode === 'add_manual' && (
                            <FlyToLocation lat={parseFloat(newHazard.lat)} lng={parseFloat(newHazard.lng)} />
                        )}

                        {currentLocation && (
                            <Marker position={[currentLocation.lat, currentLocation.lng]} icon={userIcon} zIndexOffset={1000} />
                        )}

                        {hazards.map(hazard => (
                            <div key={hazard.id}>
                                <Circle
                                    center={[hazard.position.lat, hazard.position.lng]}
                                    radius={100}
                                    pathOptions={{ color: 'red', fillColor: '#FF0000', fillOpacity: 0.2 }}
                                />
                                <Marker position={[hazard.position.lat, hazard.position.lng]} icon={redHazardIcon} />
                            </div>
                        ))}

                        {mode === 'add_map' && newHazard.lat && (
                            <Marker
                                position={[parseFloat(newHazard.lat), parseFloat(newHazard.lng)]}
                                opacity={0.7}
                                icon={redHazardIcon}
                            />
                        )}
                    </MapContainer>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
