import { useEffect, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { OWNER } from '../data/portfolioData';

export function LocationMap() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const mapId = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID';
  const [infoOpen, setInfoOpen] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
      setAuthError(
        'Google Maps authentication failed. Please check API key referrer restrictions for this domain.',
      );
    };
  }, []);

  if (!apiKey || authError) {
    return (
      <div
        role="alert"
        className="glass-panel flex min-h-[340px] flex-col items-center justify-center rounded-3xl p-8 text-center"
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-500">
          <MapPin className="h-6 w-6" />
        </div>
        <h4 className="text-base font-bold">{OWNER.address}</h4>
        <p className="mt-2 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
          {authError ??
            'Interactive Google Map requires a valid VITE_GOOGLE_MAPS_API_KEY configured for this origin.'}
        </p>
        <a
          href={OWNER.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cursor-interactive mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-1)] px-4 py-2 text-xs font-bold text-white"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="glass-panel overflow-hidden rounded-3xl p-2">
      <div className="relative h-[360px] w-full overflow-hidden rounded-2xl sm:h-[400px]">
        <APIProvider apiKey={apiKey} language="en" region="IN">
          <GoogleMap
            defaultCenter={OWNER.coordinates}
            defaultZoom={13}
            mapId={mapId}
            internalUsageAttributionIds={['gmp_git_agentskills_v1']}
            gestureHandling="cooperative"
            style={{ width: '100%', height: '100%' }}
          >
            <AdvancedMarker
              position={OWNER.coordinates}
              title={OWNER.address}
              onClick={() => setInfoOpen((prev) => !prev)}
            >
              <Pin background="#2563eb" borderColor="#1e3a8a" glyphColor="#ffffff" />
            </AdvancedMarker>
            {infoOpen && (
              <InfoWindow
                position={OWNER.coordinates}
                onCloseClick={() => setInfoOpen(false)}
              >
                <div className="max-w-[210px] p-1 text-slate-900">
                  <p className="text-xs font-extrabold">{OWNER.fullName}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-600">
                    {OWNER.address}
                  </p>
                  <a
                    href={OWNER.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
                  >
                    <Navigation className="h-3 w-3" />
                    Get Directions
                  </a>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 text-xs">
        <div className="flex items-center gap-2 font-semibold">
          <MapPin className="h-4 w-4 text-[var(--accent-2)]" />
          <span>{OWNER.address}</span>
          <span className="font-mono text-[10px] text-[var(--text-muted)]">
            ({OWNER.coordinates.lat.toFixed(4)}°N, {OWNER.coordinates.lng.toFixed(4)}°E)
          </span>
        </div>
        <a
          href={OWNER.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="cursor-interactive inline-flex items-center gap-1.5 font-bold text-[var(--accent-1)] hover:underline"
        >
          <span>Open Google Maps</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
