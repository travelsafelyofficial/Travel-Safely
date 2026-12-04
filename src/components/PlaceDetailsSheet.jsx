import { useState, useEffect, useRef } from 'react';
import {
  Navigation,
  ExternalLink,
  X,
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  MapPin,
  Trash2,
  Loader2,
  ImagePlus,
  Maximize2,
} from 'lucide-react';
import {
  fetchPlaceMedia,
  saveUserPlacePhoto,
  deleteUserPlacePhoto,
  getGoogleMapsSearchUrl,
} from '../utils/placeSearch';
import { TRANSLATIONS, formatText } from '../utils/i18n';
import { formatDistance } from '../utils/hospitalLookup';

const PlaceDetailsSheet = ({
  place,
  isNavigating = false,
  routeSummary = null,
  language = 'en',
  isSeniorMode = false,
  onNavigate,
  onEndNavigation,
  onClose,
}) => {
  const [photos, setPhotos] = useState([]);
  const [description, setDescription] = useState(null);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [caption, setCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const fileInputRef = useRef(null);

  const t = TRANSLATIONS[language === 'th' ? 'th' : 'en'];

  useEffect(() => {
    let cancelled = false;
    if (!place) return;

    setActiveIndex(0);
    setIsCollapsed(false);
    setShowUploadForm(false);
    setLoadingMedia(true);

    fetchPlaceMedia(place, language).then((media) => {
      if (cancelled) return;
      setPhotos(media.photos || []);
      setDescription(media.description || null);
      setLoadingMedia(false);
    });

    return () => {
      cancelled = true;
    };
  }, [place, language]);

  if (!place) return null;

  const currentPhoto = photos[activeIndex] || null;
  const googleMapsUrl = getGoogleMapsSearchUrl(place);

  const handlePrevPhoto = () => {
    if (photos.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const handleNextPhoto = () => {
    if (photos.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % photos.length);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const saved = await saveUserPlacePhoto(place, file, caption);
      if (saved) {
        setPhotos((prev) => [saved, ...prev]);
        setActiveIndex(0);
        setCaption('');
        setShowUploadForm(false);
      }
    } catch (err) {
      console.error('Failed to upload place photo:', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteUserPhoto = (photoId) => {
    deleteUserPlacePhoto(place, photoId);
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== photoId);
      setActiveIndex((idx) => Math.min(idx, Math.max(0, next.length - 1)));
      return next;
    });
  };

  const routeInfoLabel = routeSummary?.distanceMeters
    ? formatText(t.travelSearch.etaLabel, {
        distance: formatDistance(routeSummary.distanceMeters),
        minutes: Math.max(1, Math.round((routeSummary.durationSeconds || 0) / 60)),
      })
    : place.distanceMeters != null && Number.isFinite(place.distanceMeters)
      ? formatDistance(place.distanceMeters)
      : null;

  if (isCollapsed) {
    return (
      <div
        className={`fixed left-3 right-3 sm:left-4 sm:right-auto sm:w-96 z-[1050] ${
          isSeniorMode ? 'bottom-28' : 'bottom-4'
        }`}
      >
        <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-gray-200 px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-bold text-gray-900 text-sm truncate">{place.name}</p>
            {routeInfoLabel && (
              <p className="text-xs font-semibold text-blue-600">{routeInfoLabel}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700"
              title="Expand"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            {isNavigating && (
              <button
                type="button"
                onClick={onEndNavigation}
                className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                {t.endNavigation}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        className={`fixed left-3 right-3 sm:left-4 sm:right-auto z-[1050] ${
          isSeniorMode ? 'bottom-28 sm:w-[26rem]' : 'bottom-4 sm:w-[24rem]'
        }`}
      >
        <div className="bg-white/98 backdrop-blur-md rounded-3xl shadow-2xl border border-gray-200 overflow-hidden">
          {/* Photo Gallery Banner */}
          <div className="relative h-44 sm:h-48 bg-gradient-to-br from-slate-800 via-blue-900 to-indigo-900">
            {loadingMedia && photos.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-2">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span className="text-xs font-medium">{t.travelSearch.photosLoading}</span>
              </div>
            ) : currentPhoto ? (
              <>
                <img
                  src={currentPhoto.url}
                  alt={currentPhoto.caption || place.name}
                  onClick={() => setLightboxOpen(true)}
                  className="w-full h-full object-cover cursor-zoom-in"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30 pointer-events-none" />

                {/* Source & Attribution Badge */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="bg-black/65 backdrop-blur-sm text-white text-[11px] font-semibold px-2.5 py-1 rounded-full">
                    {t.travelSearch.sources[currentPhoto.source] || t.travelSearch.sources.commons}
                  </span>
                  {photos.length > 1 && (
                    <span className="bg-black/65 backdrop-blur-sm text-white text-[11px] font-semibold px-2 py-1 rounded-full">
                      {formatText(t.travelSearch.photoCount, {
                        current: activeIndex + 1,
                        total: photos.length,
                      })}
                    </span>
                  )}
                </div>

                {/* Prev / Next Arrows */}
                {photos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrevPhoto}
                      className="absolute left-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 hover:bg-black/75 text-white transition-colors"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextPhoto}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-black/50 hover:bg-black/75 text-white transition-colors"
                      aria-label="Next photo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}

                {/* Caption & Delete / Zoom Controls */}
                <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    {currentPhoto.caption && (
                      <p className="text-xs font-semibold truncate">{currentPhoto.caption}</p>
                    )}
                    {currentPhoto.uploader && (
                      <p className="text-[10px] text-white/80 truncate">{currentPhoto.uploader}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {currentPhoto.source === 'user' && (
                      <button
                        type="button"
                        onClick={() => handleDeleteUserPhoto(currentPhoto.id)}
                        className="p-1.5 rounded-full bg-red-600/80 hover:bg-red-600 text-white"
                        title={t.travelSearch.deletePhoto}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      className="p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white"
                      title="Zoom photo"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/90 px-6 text-center gap-2">
                <Camera className="w-8 h-8 opacity-75" />
                <p className="text-xs font-medium leading-snug">{t.travelSearch.noPhotosYet}</p>
              </div>
            )}

            {/* Top-Right Sheet Controls */}
            <div className="absolute top-3 right-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowUploadForm((prev) => !prev)}
                className="flex items-center gap-1 bg-white/95 hover:bg-white text-gray-900 text-xs font-bold px-2.5 py-1.5 rounded-full shadow"
                title={t.travelSearch.addPhoto}
              >
                <ImagePlus className="w-3.5 h-3.5 text-blue-600" />
                <span>{t.travelSearch.addPhoto}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white"
                title="Minimize"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-full bg-black/60 hover:bg-black/80 text-white"
                title={t.travelSearch.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Inline Photo Upload Drawer */}
          {showUploadForm && (
            <div className="bg-blue-50 border-b border-blue-100 px-4 py-3 flex flex-col gap-2">
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder={t.travelSearch.captionPlaceholder}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-blue-200 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <label className="w-full cursor-pointer flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2 px-3 rounded-lg transition-colors">
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{t.travelSearch.uploadingPhoto}</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    <span>{t.travelSearch.uploadPhotoLabel}</span>
                  </>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Place Metadata & Actions */}
          <div className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className={`font-black text-gray-900 leading-tight ${isSeniorMode ? 'text-xl' : 'text-lg'}`}>
                  {place.name}
                </h3>
                <div className="flex items-center flex-wrap gap-2 mt-1">
                  {place.type && (
                    <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {place.type.replace(/_/g, ' ')}
                    </span>
                  )}
                  {routeInfoLabel && (
                    <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {routeInfoLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {place.displayName && (
              <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">{place.displayName}</p>
            )}

            {description && (
              <p className="text-xs text-gray-700 mt-2 line-clamp-3 leading-relaxed bg-gray-50 p-2.5 rounded-xl border border-gray-100">
                {description}
              </p>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 mt-3.5">
              {isNavigating ? (
                <button
                  type="button"
                  onClick={onEndNavigation}
                  className={`flex-1 bg-red-600 hover:bg-red-700 text-white font-black rounded-xl flex items-center justify-center gap-2 shadow-lg transition-colors ${
                    isSeniorMode ? 'py-3.5 text-base' : 'py-2.5 text-sm'
                  }`}
                >
                  <X className="w-4 h-4" />
                  <span>{t.endNavigation}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate?.(place)}
                  className={`flex-1 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-xl flex items-center justify-center gap-2 shadow-lg transition-colors ${
                    isSeniorMode ? 'py-3.5 text-base' : 'py-2.5 text-sm'
                  }`}
                >
                  <Navigation className="w-4 h-4" />
                  <span>{t.travelSearch.navigateHere}</span>
                </button>
              )}

              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`shrink-0 bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-sm transition-colors px-3.5 ${
                  isSeniorMode ? 'py-3.5 text-sm' : 'py-2.5 text-xs'
                }`}
                title={t.travelSearch.googleMapsPhotos}
              >
                <ExternalLink className="w-4 h-4 text-emerald-600" />
                <span>{t.travelSearch.openGoogleMaps}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {lightboxOpen && currentPhoto && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[12000] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white"
            aria-label="Close lightbox"
          >
            <X className="w-6 h-6" />
          </button>
          <div className="max-w-3xl max-h-[85vh] flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <img
              src={currentPhoto.url}
              alt={currentPhoto.caption || place.name}
              className="max-h-[75vh] w-auto rounded-2xl object-contain shadow-2xl"
            />
            <div className="text-center text-white">
              <p className="font-bold text-sm">{currentPhoto.caption || place.name}</p>
              {currentPhoto.uploader && (
                <p className="text-xs text-white/75">{currentPhoto.uploader}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default PlaceDetailsSheet;
