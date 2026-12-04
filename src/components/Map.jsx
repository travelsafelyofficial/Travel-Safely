import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap, useMapEvents, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { getRoadRouteDetails } from '../utils/routing';

// Fix default icon issue with webpack/vite
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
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

// New User Icon (Blue Dot)
const userIcon = L.divIcon({
    className: 'custom-user-icon',
    html: `<div style="background-color: #4285F4; width: 15px; height: 15px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5);"></div>`,
    iconSize: [15, 15],
    iconAnchor: [7, 7]
});

// Component to handle map clicks
const MapEvents = ({ onMapClick }) => {
    useMapEvents({
        click: (e) => {
            // "Unlock" audio for browsers
            if ('speechSynthesis' in window) {
                const unlocker = new SpeechSynthesisUtterance('');
                unlocker.volume = 0;
                window.speechSynthesis.speak(unlocker);
            }
            onMapClick && onMapClick({ latLng: { lat: () => e.latlng.lat, lng: () => e.latlng.lng } });
        },
    });
    return null;
};

// Component to sync map size (fixes "sync on scroll" issue)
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

// Component to update center smoothly when user location changes
const RecenterAutomatically = ({ lat, lng, disabled = false }) => {
    const map = useMap();
    useEffect(() => {
        if (lat && lng && !disabled) {
            // Use setView for a more reliable, non-animated snap if the distance is small
            // but keep flyTo if we want the smooth effect for initial load.
            // For real-time tracking, flyTo can sometimes fight with manual scrolling.
            map.setView([lat, lng], map.getZoom(), { animate: true, duration: 1 });
        }
    }, [lat, lng, disabled, map]);
    return null;
};

// Component to fly map to a searched/focused place
const FlyToTarget = ({ target }) => {
    const map = useMap();
    useEffect(() => {
        if (target?.lat && target?.lng) {
            map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 15), { duration: 1 });
        }
    }, [target?.lat, target?.lng, map]);
    return null;
};

const Map = ({
    userLocation,
    hazards = [],
    destination = null,
    focusLocation = null,
    alertRadius = 100,
    onMapClick,
    onRouteChange,
    onRouteSummaryChange,
}) => {
    const defaultCenter = [13.7563, 100.5018]; // Bangkok
    const [route, setRoute] = React.useState([]);

    useEffect(() => {
        const fetchRoute = async () => {
            if (userLocation && destination) {
                const details = await getRoadRouteDetails(userLocation, destination);
                const nextRoute = details?.coordinates || [
                    [userLocation.lat, userLocation.lng],
                    [destination.lat, destination.lng],
                ];
                setRoute(nextRoute);
                onRouteChange?.(nextRoute);
                onRouteSummaryChange?.(
                    details
                        ? { distanceMeters: details.distanceMeters, durationSeconds: details.durationSeconds }
                        : null
                );
            } else {
                setRoute([]);
                onRouteChange?.([]);
                onRouteSummaryChange?.(null);
            }
        };

        fetchRoute();
    }, [userLocation, destination, onRouteChange, onRouteSummaryChange]);

    return (
        <MapContainer
            center={userLocation ? [userLocation.lat, userLocation.lng] : defaultCenter}
            zoom={15}
            style={{ width: '100%', height: '100vh' }}
        >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            <AutoInvalidateSize />

            {/* Handle Clicks */}
            <MapEvents onMapClick={onMapClick} />

            {/* Fly to searched place when selected */}
            {focusLocation && <FlyToTarget target={focusLocation} />}

            {/* Recenter on User */}
            {userLocation && (
                <RecenterAutomatically
                    lat={userLocation.lat}
                    lng={userLocation.lng}
                    disabled={Boolean(focusLocation && !destination)}
                />
            )}

            {/* User Location Marker */}
            {userLocation && (
                <Marker
                    position={[userLocation.lat, userLocation.lng]}
                    icon={userIcon}
                    zIndexOffset={1000}
                >
                    <Popup>Your Location</Popup>
                </Marker>
            )}

            {/* Hazards */}
            {hazards.map((hazard) => (
                <React.Fragment key={hazard.id}>
                    <Circle
                        center={[hazard.position.lat, hazard.position.lng]}
                        radius={alertRadius}
                        pathOptions={{ color: 'red', fillColor: '#FF0000', fillOpacity: 0.2 }}
                    />
                    <Marker position={[hazard.position.lat, hazard.position.lng]} icon={redHazardIcon}>
                        <Popup>{hazard.name}</Popup>
                    </Marker>
                </React.Fragment>
            ))}

            {/* Preview Marker for searched place before navigation starts */}
            {focusLocation && !destination && (
                <Marker position={[focusLocation.lat, focusLocation.lng]}>
                    <Popup>{focusLocation.name || 'Selected Place'}</Popup>
                </Marker>
            )}

            {/* Destination & Road Route */}
            {destination && (
                <>
                    <Marker position={[destination.lat, destination.lng]} >
                        <Popup>{destination.name || 'Destination'}</Popup>
                    </Marker>
                    {route.length > 0 && (
                        <Polyline
                            positions={route}
                            pathOptions={{ color: '#3b82f6', weight: 6, opacity: 0.8 }}
                        />
                    )}
                </>
            )}
        </MapContainer>
    );
};

export default React.memo(Map);
