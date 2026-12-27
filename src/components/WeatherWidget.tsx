import { useEffect, useState } from 'react';
import { CloudSun, Droplets, Search, Wind, Loader2 } from 'lucide-react';
import { OWNER } from '../data/portfolioData';

interface WeatherData {
  city: string;
  temp: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  code: number;
  dailyMax: number[];
  dailyMin: number[];
  dailyDates: string[];
}

function describeCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code <= 3) return 'Partly Cloudy';
  if (code <= 48) return 'Misty / Fog';
  if (code <= 67) return 'Light Rain';
  if (code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Pleasant';
}

export function WeatherWidget() {
  const [query, setQuery] = useState('Ghattu');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadByCoords = async (lat: number, lng: number, label: string) => {
    setLoading(true);
    setError(null);
    try {
      let res = await fetch(`/api/weather?lat=${lat}&lng=${lng}`);
      if (!res.ok) {
        res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=5`,
        );
      }
      if (!res.ok) throw new Error('Weather unavailable');
      const data = await res.json();
      setWeather({
        city: label,
        temp: Math.round(data.current?.temperature_2m ?? 0),
        feelsLike: Math.round(data.current?.apparent_temperature ?? 0),
        humidity: Math.round(data.current?.relative_humidity_2m ?? 0),
        wind: Math.round(data.current?.wind_speed_10m ?? 0),
        code: Number(data.current?.weather_code ?? 0),
        dailyMax: data.daily?.temperature_2m_max?.slice(0, 4) ?? [],
        dailyMin: data.daily?.temperature_2m_min?.slice(0, 4) ?? [],
        dailyDates: data.daily?.time?.slice(0, 4) ?? [],
      });
    } catch {
      setError('Could not fetch live weather right now. Try searching again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadByCoords(OWNER.coordinates.lat, OWNER.coordinates.lng, 'Ghattu, 509129');
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      let res = await fetch(`/api/city-search?q=${encodeURIComponent(trimmed)}`);
      if (!res.ok) {
        res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=5&language=en&format=json`,
        );
      }
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      const first = data.results?.[0];
      if (!first) {
        setError(`No city found for "${trimmed}".`);
        setLoading(false);
        return;
      }
      await loadByCoords(
        first.latitude,
        first.longitude,
        `${first.name}${first.admin1 ? `, ${first.admin1}` : ''}`,
      );
    } catch {
      setError('Unable to look up city right now.');
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel rounded-2xl p-4">
      <form onSubmit={handleSearch} className="mb-3 flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Check city weather (e.g. Hyderabad)..."
            className="h-9 w-full rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] pl-9 pr-3 text-xs outline-none focus:border-[var(--accent-1)]"
          />
        </div>
        <button
          type="submit"
          className="cursor-interactive rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-3.5 text-xs font-bold text-white transition hover:brightness-110"
        >
          Check
        </button>
      </form>

      {loading && (
        <div className="flex items-center justify-center gap-2 py-5 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Fetching live forecast...</span>
        </div>
      )}

      {!loading && error && (
        <p className="py-3 text-center text-xs text-rose-500">{error}</p>
      )}

      {!loading && weather && (
        <div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-[var(--text-muted)]">{weather.city}</p>
              <p className="text-3xl font-extrabold tracking-tight">{weather.temp}°C</p>
              <p className="text-xs font-medium text-[var(--accent-1)]">
                {describeCode(weather.code)} • Feels {weather.feelsLike}°C
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-500/15 text-cyan-400">
              <CloudSun className="h-7 w-7" />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3 py-2">
              <Droplets className="h-3.5 w-3.5 text-sky-400" />
              <span>Humidity: {weather.humidity}%</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3 py-2">
              <Wind className="h-3.5 w-3.5 text-teal-400" />
              <span>Wind: {weather.wind} km/h</span>
            </div>
          </div>

          {weather.dailyDates.length > 0 && (
            <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[10px]">
              {weather.dailyDates.map((d, i) => (
                <div
                  key={d}
                  className="rounded-lg border border-[var(--border-glass)] px-1 py-1.5"
                >
                  <p className="font-semibold text-[var(--text-muted)]">
                    {new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
                      weekday: 'short',
                    })}
                  </p>
                  <p className="mt-0.5 font-bold">
                    {Math.round(weather.dailyMax[i] ?? 0)}°
                  </p>
                  <p className="text-[var(--text-muted)]">
                    {Math.round(weather.dailyMin[i] ?? 0)}°
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
