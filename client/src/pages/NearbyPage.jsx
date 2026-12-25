import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  MapPin,
  LocateFixed,
  Navigation,
  Phone,
  Globe,
  Clock3,
  Star,
  Info,
  RefreshCw,
  Building2,
  Pill,
  Stethoscope,
  UserRound,
  Smile,
  AlertTriangle,
  ExternalLink,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../api/client.js';
import EmptyState from '../components/EmptyState.jsx';
import { formatDistance } from '../utils/format.js';

const TYPE_TABS = [
  { value: 'all', label: 'All' },
  { value: 'hospital', label: 'Hospitals' },
  { value: 'pharmacy', label: 'Pharmacies' },
  { value: 'clinic', label: 'Clinics' },
  { value: 'doctor', label: 'Doctors' },
];

const RADIUS_OPTIONS = [
  { value: 2000, label: 'Within 2 km' },
  { value: 5000, label: 'Within 5 km' },
  { value: 10000, label: 'Within 10 km' },
];

const KIND_ICONS = {
  hospital: Building2,
  pharmacy: Pill,
  clinic: Stethoscope,
  doctor: UserRound,
  dentist: Smile,
};

function fallbackLinks(coords, specialty) {
  if (!coords) return [];
  const origin = `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;
  const links = [
    {
      label: 'Hospitals near me',
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`hospital near ${origin}`)}`,
    },
    {
      label: 'Pharmacies near me',
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`pharmacy near ${origin}`)}`,
    },
  ];
  if (specialty) {
    links.push({
      label: `${specialty} near me`,
      url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${specialty} near ${origin}`)}`,
    });
  }
  return links;
}

function geoErrorMessage(error) {
  if (!error) return 'Could not get your location.';
  if (error.code === 1) return 'Location permission was denied. Allow location access in your browser, then try again.';
  if (error.code === 2) return 'Your location is unavailable right now. Check that location services are on and try again.';
  if (error.code === 3) return 'Finding your location took too long. Please try again.';
  return 'Could not get your location. Please try again.';
}

export default function NearbyPage() {
  const [searchParams] = useSearchParams();
  const specialty = searchParams.get('specialty') || '';
  const consultationId = searchParams.get('consultation') || '';
  const initialType = searchParams.get('type') || 'all';

  const [coords, setCoords] = useState(null);
  const [geoState, setGeoState] = useState('idle');
  const [geoError, setGeoError] = useState('');
  const [radius, setRadius] = useState(5000);
  const [type, setType] = useState(TYPE_TABS.some((tab) => tab.value === initialType) ? initialType : 'all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoState('error');
      setGeoError('This browser does not support location. Use the Google Maps links below instead.');
      return;
    }
    setGeoState('locating');
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setGeoState('ready');
      },
      (geoErr) => {
        setGeoState('error');
        setGeoError(geoErrorMessage(geoErr));
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }
    );
  }, []);

  const load = useCallback(async () => {
    if (!coords) return;
    setLoading(true);
    setError('');
    try {
      const response = await api.nearby({
        lat: coords.lat,
        lng: coords.lng,
        radius,
        type,
        specialty,
      });
      setData(response);
    } catch (err) {
      setError(err.message || 'Could not search for nearby care.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [coords, radius, type, specialty]);

  useEffect(() => {
    load();
  }, [load]);

  const links = useMemo(() => data?.searchLinks || fallbackLinks(coords, specialty), [data, coords, specialty]);
  const places = data?.places || [];

  return (
    <div className="page nearby-page">
      <div className="page-heading">
        {consultationId && (
          <Link to={`/app/consultations/${consultationId}`} className="back-link">
            <ArrowLeft size={17} aria-hidden="true" /> Back to your summary
          </Link>
        )}
        <span className="eyebrow">
          <MapPin size={15} aria-hidden="true" /> Nearby care
        </span>
        <h1>Care near you</h1>
        <p>
          Find hospitals, clinics, doctors and pharmacies around you. Your location is used only for this search and is
          not stored by MediMe.
        </p>
        {specialty && (
          <div className="specialty-chip">
            <Stethoscope size={16} aria-hidden="true" />
            <span>
              Suggested for your consultation: <strong>{specialty}</strong>
            </span>
          </div>
        )}
      </div>

      <section className="card location-card">
        {geoState === 'idle' && (
          <div className="location-idle">
            <span className="location-icon">
              <LocateFixed size={28} aria-hidden="true" />
            </span>
            <div>
              <h2>Turn on your location</h2>
              <p>
                We will look for hospitals, clinics and pharmacies within your chosen radius. Nothing is shared with
                other users.
              </p>
            </div>
            <button type="button" className="btn btn-primary btn-lg" onClick={locate}>
              <LocateFixed size={18} aria-hidden="true" /> Use my location
            </button>
          </div>
        )}

        {geoState === 'locating' && (
          <div className="location-status">
            <span className="spinner spinner-dark" aria-hidden="true" />
            <div>
              <strong>Finding your location…</strong>
              <span>Your browser may ask for permission.</span>
            </div>
          </div>
        )}

        {geoState === 'error' && (
          <div className="location-error">
            <span className="location-icon location-icon-warn">
              <AlertTriangle size={24} aria-hidden="true" />
            </span>
            <div>
              <h2>We could not get your location</h2>
              <p>{geoError}</p>
              <p className="fine-print">
                Location needs HTTPS (or localhost) and permission from your browser. You can still use the Google Maps
                searches below once you share a location, or open Google Maps directly.
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={locate}>
              <RefreshCw size={17} aria-hidden="true" /> Try again
            </button>
          </div>
        )}

        {geoState === 'ready' && coords && (
          <div className="location-ready">
            <div className="location-ready-left">
              <span className="location-icon location-icon-ready">
                <MapPin size={24} aria-hidden="true" />
              </span>
              <div>
                <strong>Using your approximate location</strong>
                <span>
                  {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)} · not stored
                </span>
              </div>
            </div>
            <div className="location-controls">
              <label className="compact-field">
                <span>Radius</span>
                <select value={radius} onChange={(event) => setRadius(Number(event.target.value))}>
                  {RADIUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={locate}>
                <LocateFixed size={16} aria-hidden="true" /> Update location
              </button>
            </div>
          </div>
        )}
      </section>

      {geoState === 'ready' && (
        <div className="nearby-tabs" role="tablist" aria-label="Type of care">
          {TYPE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={type === tab.value}
              className={`filter-tab ${type === tab.value ? 'is-active' : ''}`}
              onClick={() => setType(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="form-alert form-alert-error" role="alert">
          {error}
          <button type="button" className="btn btn-ghost btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      )}

      {loading && (
        <div className="place-grid" aria-label="Loading nearby places">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="skeleton skeleton-place" />
          ))}
        </div>
      )}

      {!loading && geoState === 'ready' && data && (
        <>
          {data.notice && (
            <div className={`nearby-notice ${data.source === 'links' ? 'nearby-notice-warn' : ''}`}>
              <Info size={18} aria-hidden="true" />
              <p>{data.notice}</p>
            </div>
          )}

          {places.length > 0 ? (
            <div className="place-grid">
              {places.map((place) => {
                const Icon = KIND_ICONS[place.kind] || Building2;
                return (
                  <article key={place.id} className="card place-card">
                    <div className="place-top">
                      <span className={`place-icon place-icon-${place.kind}`}>
                        <Icon size={22} aria-hidden="true" />
                      </span>
                      <div className="place-title">
                        <span className="place-kind">{place.kindLabel}</span>
                        <h2>{place.name}</h2>
                      </div>
                      <span className="distance-pill">{formatDistance(place.distanceKm)}</span>
                    </div>

                    <p className="place-address">
                      <MapPin size={15} aria-hidden="true" /> {place.address}
                    </p>

                    <div className="place-facts">
                      {place.openNow !== null && place.openNow !== undefined && (
                        <span className={`place-fact ${place.openNow ? 'place-open' : 'place-closed'}`}>
                          <Clock3 size={14} aria-hidden="true" /> {place.openNow ? 'Open now' : 'Closed now'}
                        </span>
                      )}
                      {place.rating && (
                        <span className="place-fact">
                          <Star size={14} aria-hidden="true" /> {place.rating}
                          {place.ratingCount ? ` (${place.ratingCount})` : ''}
                        </span>
                      )}
                      {place.openingHours && (
                        <span className="place-fact place-hours">
                          <Clock3 size={14} aria-hidden="true" /> {place.openingHours}
                        </span>
                      )}
                    </div>

                    <div className="place-actions">
                      <a
                        href={place.directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-primary btn-sm"
                      >
                        <Navigation size={15} aria-hidden="true" /> Directions
                      </a>
                      {place.phone && (
                        <a href={`tel:${place.phone.replace(/\s+/g, '')}`} className="btn btn-secondary btn-sm">
                          <Phone size={15} aria-hidden="true" /> Call
                        </a>
                      )}
                      {place.website && (
                        <a
                          href={place.website}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-ghost btn-sm"
                        >
                          <Globe size={15} aria-hidden="true" /> Website
                        </a>
                      )}
                      <a
                        href={place.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-ghost btn-sm"
                      >
                        <ExternalLink size={15} aria-hidden="true" /> Map
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="card">
              <EmptyState
                icon={MapPin}
                title="No live listings found in this radius"
                text="Try a wider radius or a different type of care. The Google Maps searches below are a good fallback."
              />
            </div>
          )}
        </>
      )}

      {(geoState === 'ready' || geoState === 'error') && links.length > 0 && (
        <section className="card map-links-card">
          <div>
            <span className="card-kicker">Search on Google Maps</span>
            <h2>{specialty ? `Looking for a ${specialty}?` : 'Prefer to search on your own?'}</h2>
            <p>These links open Google Maps in a new tab with your location and the right search term.</p>
          </div>
          <div className="map-links">
            {links.map((link) => (
              <a key={link.label} href={link.url} target="_blank" rel="noreferrer" className="btn btn-secondary">
                <ExternalLink size={16} aria-hidden="true" /> {link.label}
              </a>
            ))}
          </div>
        </section>
      )}

      {geoState === 'idle' && (
        <section className="card map-links-card">
          <div>
            <span className="card-kicker">No location yet</span>
            <h2>You can still search Google Maps</h2>
            <p>
              Use the button above to share your location, or open Google Maps and search for a hospital or pharmacy
              near you. In an emergency, call 108 or 112.
            </p>
          </div>
          <div className="map-links">
            <a
              href="https://www.google.com/maps/search/hospital+near+me"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              <ExternalLink size={16} aria-hidden="true" /> Hospitals near me
            </a>
            <a
              href="https://www.google.com/maps/search/pharmacy+near+me"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary"
            >
              <ExternalLink size={16} aria-hidden="true" /> Pharmacies near me
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
