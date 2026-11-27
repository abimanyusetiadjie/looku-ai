import { useState, useCallback } from "react";

export interface WeatherData {
  temperature: number;
  condition: string;
  location: string;
  isSimulated: boolean; // true jika user menolak akses lokasi, fallback ke data Jakarta
}

const DEFAULT_WEATHER: WeatherData = {
  temperature: 33,
  condition: "Tropis Siang Hari",
  location: "JAKARTA",
  isSimulated: true,
};

const WEATHER_CACHE_KEY = "looku_weather_cache_v1";
const WEATHER_TTL_MS = 20 * 60 * 1000; // 20 menit

let memoryWeatherCache: { data: WeatherData; ts: number } | null = null;
let inFlightWeatherPromise: Promise<WeatherData> | null = null;

// Mapping WMO Weather Code dari Open-Meteo ke Bahasa Indonesia
const weatherCodeMap: Record<number, string> = {
  0: "Cerah",
  1: "Cerah Berawan",
  2: "Berawan",
  3: "Mendung",
  45: "Berkabut",
  48: "Kabut Tebal",
  51: "Gerimis Ringan",
  53: "Gerimis Sedang",
  55: "Gerimis Lebat",
  61: "Hujan Ringan",
  63: "Hujan Sedang",
  65: "Hujan Lebat",
  80: "Hujan Badai",
  95: "Badai Petir",
};

function readFreshSessionWeather(): WeatherData | null {
  if (memoryWeatherCache && Date.now() - memoryWeatherCache.ts < WEATHER_TTL_MS) {
    return memoryWeatherCache.data;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: WeatherData; ts?: number };
    if (parsed?.data && parsed?.ts && Date.now() - parsed.ts < WEATHER_TTL_MS) {
      memoryWeatherCache = { data: parsed.data, ts: parsed.ts };
      return parsed.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeSessionWeather(data: WeatherData): void {
  const entry = { data, ts: Date.now() };
  memoryWeatherCache = entry;
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // ignore storage quota errors
  }
}

async function resolveSharedWeather(): Promise<WeatherData> {
  const cached = readFreshSessionWeather();
  if (cached) return cached;

  if (inFlightWeatherPromise) {
    return inFlightWeatherPromise;
  }

  inFlightWeatherPromise = new Promise<WeatherData>((resolve) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      resolve(DEFAULT_WEATHER);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude: lat, longitude: lon } = position.coords;
          const [weatherRes, geoRes] = await Promise.all([
            fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code`),
            fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`).catch(() => null),
          ]);

          const weatherData = await weatherRes.json();
          const geoData = geoRes && geoRes.ok ? await geoRes.json().catch(() => ({})) : {};

          const temp = Math.round(weatherData?.current?.temperature_2m ?? 33);
          const code = weatherData?.current?.weather_code;
          const conditionStr = weatherCodeMap[code] || "Berawan";
          const city = geoData?.address?.city || geoData?.address?.town || geoData?.address?.county || "LOKASI ANDA";

          const result: WeatherData = {
            temperature: temp,
            condition: conditionStr,
            location: String(city).toUpperCase(),
            isSimulated: false,
          };
          writeSessionWeather(result);
          resolve(result);
        } catch {
          resolve(DEFAULT_WEATHER);
        }
      },
      () => {
        // Fallback Jakarta: cache brief result so other hook mounts don't re-prompt GPS repeatedly
        writeSessionWeather(DEFAULT_WEATHER);
        resolve(DEFAULT_WEATHER);
      },
      { timeout: 8000, maximumAge: 600000 }
    );
  }).finally(() => {
    inFlightWeatherPromise = null;
  });

  return inFlightWeatherPromise;
}

export function useWeather() {
  const [weather, setWeather] = useState<WeatherData>(() => readFreshSessionWeather() || DEFAULT_WEATHER);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error] = useState<string | null>(null);

  const refreshWeather = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await resolveSharedWeather();
      setWeather(data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { weather, isLoading, error, refreshWeather };
}
