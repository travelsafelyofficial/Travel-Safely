import { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Loader2,
  MapPin,
  Landmark,
  Utensils,
  Fuel,
  HeartPulse,
  ShoppingBag,
} from 'lucide-react';
import {
  searchTravelPlaces,
  searchNearbyCategory,
  TRAVEL_CATEGORIES,
} from '../utils/placeSearch';
import { TRANSLATIONS } from '../utils/i18n';
import { formatDistance } from '../utils/hospitalLookup';

const CATEGORY_ICONS = {
  attractions: Landmark,
  food: Utensils,
  fuel: Fuel,
  hospital: HeartPulse,
  shopping: ShoppingBag,
};

const PlaceSearchBar = ({
  userLocation,
  language = 'en',
  isSeniorMode = false,
  onSelectPlace,
}) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const t = TRANSLATIONS[language === 'th' ? 'th' : 'en'];

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  const handleQueryChange = (nextValue) => {
    setQuery(nextValue);
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

    const trimmed = nextValue.trim();
    if (!trimmed) {
      setActiveCategory(null);
      setResults([]);
      setHasSearched(false);
      setIsOpen(false);
      return;
    }

    if (trimmed.length < 2) return;

    debounceTimerRef.current = setTimeout(async () => {
      setIsSearching(true);
      setActiveCategory(null);
      const found = await searchTravelPlaces(trimmed, userLocation, language);
      setResults(found);
      setHasSearched(true);
      setIsOpen(true);
      setIsSearching(false);
    }, 400);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setIsSearching(true);
    setActiveCategory(null);
    const found = await searchTravelPlaces(trimmed, userLocation, language);
    setResults(found);
    setHasSearched(true);
    setIsOpen(true);
    setIsSearching(false);
  };

  const handleCategoryClick = async (categoryKey) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (activeCategory === categoryKey && isOpen) {
      setIsOpen(false);
      setActiveCategory(null);
      return;
    }
    setActiveCategory(categoryKey);
    setQuery('');
    setIsSearching(true);
    setIsOpen(true);
    const found = await searchNearbyCategory(categoryKey, userLocation, language);
    setResults(found);
    setHasSearched(true);
    setIsSearching(false);
  };

  const handleSelect = (place) => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    setIsOpen(false);
    setQuery(place.name);
    onSelectPlace?.(place);
  };

  const handleClear = () => {
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    setQuery('');
    setResults([]);
    setActiveCategory(null);
    setHasSearched(false);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="w-full max-w-xl relative">
      <form
        onSubmit={handleSubmit}
        className={`flex items-center gap-2 bg-white/95 backdrop-blur-md shadow-xl border border-gray-200 transition-all focus-within:ring-2 focus-within:ring-blue-500 ${
          isSeniorMode ? 'rounded-2xl px-4 py-3' : 'rounded-full px-4 py-2.5'
        }`}
      >
        <Search className={`${isSeniorMode ? 'w-6 h-6' : 'w-5 h-5'} text-blue-600 shrink-0`} />
        <input
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onFocus={() => {
            if (results.length > 0 || hasSearched) setIsOpen(true);
          }}
          placeholder={t.travelSearch.placeholder}
          className={`w-full bg-transparent text-gray-900 placeholder-gray-500 focus:outline-none font-medium ${
            isSeniorMode ? 'text-base' : 'text-sm'
          }`}
        />
        {isSearching && <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />}
        {(query || activeCategory) && !isSearching && (
          <button
            type="button"
            onClick={handleClear}
            className="p-1 text-gray-400 hover:text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {/* Quick Category Chips */}
      <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1 no-scrollbar">
        {TRAVEL_CATEGORIES.map(({ key }) => {
          const Icon = CATEGORY_ICONS[key] || MapPin;
          const isSelected = activeCategory === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleCategoryClick(key)}
              className={`shrink-0 flex items-center gap-1.5 rounded-full shadow-md border font-semibold transition-all ${
                isSeniorMode ? 'px-3.5 py-2 text-sm' : 'px-3 py-1.5 text-xs'
              } ${
                isSelected
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white/95 hover:bg-white text-gray-800 border-gray-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{t.travelSearch.categories[key]}</span>
            </button>
          );
        })}
      </div>

      {/* Results Dropdown */}
      {isOpen && (
        <div className="mt-1.5 bg-white/98 backdrop-blur-md rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-72 overflow-y-auto">
          {isSearching ? (
            <div className="p-4 flex items-center justify-center gap-2 text-sm text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              <span>{t.travelSearch.searching}</span>
            </div>
          ) : results.length === 0 ? (
            <div className="p-4 text-center text-sm text-gray-500">
              {t.travelSearch.noResults}
            </div>
          ) : (
            <ul className="divide-y divide-gray-100">
              {results.map((place) => (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(place)}
                    className="w-full text-left px-4 py-3 hover:bg-blue-50/80 transition-colors flex items-start gap-3"
                  >
                    <div className="mt-0.5 p-2 rounded-full bg-blue-50 text-blue-600 shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`font-bold text-gray-900 truncate ${isSeniorMode ? 'text-base' : 'text-sm'}`}>
                          {place.name}
                        </p>
                        {place.distanceMeters != null && Number.isFinite(place.distanceMeters) && (
                          <span className="text-xs font-semibold text-blue-600 shrink-0">
                            {formatDistance(place.distanceMeters)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 truncate mt-0.5">{place.displayName}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export default PlaceSearchBar;
