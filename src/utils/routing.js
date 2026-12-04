export const getRoadRouteDetails = async (start, end) => {
    if (!start || !end) return null;

    try {
        // OSRM Public API
        const url = `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`;

        const response = await fetch(url);
        const data = await response.json();

        if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
            console.error('OSRM Routing Error:', data.message || data.code);
            return null;
        }

        const primaryRoute = data.routes[0];
        // OSRM returns [lng, lat], so we reverse them for Leaflet
        const coordinates = primaryRoute.geometry.coordinates.map(coord => [coord[1], coord[0]]);
        return {
            coordinates,
            distanceMeters: primaryRoute.distance ?? null,
            durationSeconds: primaryRoute.duration ?? null,
        };
    } catch (error) {
        console.error('Failed to fetch road route:', error);
        return null;
    }
};

export const getRoadRoute = async (start, end) => {
    const details = await getRoadRouteDetails(start, end);
    return details ? details.coordinates : null;
};
