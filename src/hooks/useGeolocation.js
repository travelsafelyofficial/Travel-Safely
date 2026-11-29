import { useState, useEffect, useRef } from 'react';
import { calculateDistance } from '../utils/geometry';

const MAX_HISTORY_LENGTH = 8;

export const useGeolocation = (enableTracking = true) => {
    const [location, setLocation] = useState(null);
    const [locationHistory, setLocationHistory] = useState([]);
    const [error, setError] = useState(() =>
        !navigator.geolocation ? 'Geolocation is not supported by your browser' : null
    );
    const lastLoc = useRef(null);

    useEffect(() => {
        if (!navigator.geolocation || !enableTracking) {
            return;
        }

        const handleSuccess = (position) => {
            const { latitude, longitude, speed, heading, accuracy } = position.coords;
            const timestamp = position.timestamp || Date.now();
            const newLocation = {
                lat: latitude,
                lng: longitude,
                speed: typeof speed === 'number' && speed >= 0 ? speed : null,
                heading: typeof heading === 'number' && !Number.isNaN(heading) ? heading : null,
                accuracy: accuracy ?? null,
                timestamp,
            };

            const movedDistance = lastLoc.current ? calculateDistance(lastLoc.current, newLocation) : Infinity;

            if (!lastLoc.current || movedDistance > 5) {
                const prev = lastLoc.current;
                let derivedSpeedMs = newLocation.speed ?? 0;
                if (newLocation.speed == null && prev) {
                    const dt = Math.max((timestamp - prev.timestamp) / 1000, 0.5);
                    derivedSpeedMs = movedDistance / dt;
                }

                lastLoc.current = newLocation;
                setLocation(newLocation);
                setLocationHistory((history) => [
                    ...history.slice(-(MAX_HISTORY_LENGTH - 1)),
                    { ...newLocation, speedMs: derivedSpeedMs },
                ]);
                setError(null);
            }
        };

        const handleError = (err) => {
            setError(err.message);
        };

        navigator.geolocation.getCurrentPosition(handleSuccess, handleError, {
            enableHighAccuracy: true,
        });

        const watchId = navigator.geolocation.watchPosition(handleSuccess, handleError, {
            enableHighAccuracy: true,
            maximumAge: 5000,
            timeout: 15000,
        });

        return () => navigator.geolocation.clearWatch(watchId);
    }, [enableTracking]);

    return { location, locationHistory, error };
};
