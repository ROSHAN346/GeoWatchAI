"use client";

import { useState, useEffect } from "react";
import { Cloud, Sun, CloudRain, Wind, Droplets, CloudLightning, Snowflake, CloudSun, CloudFog, CloudDrizzle, Loader2 } from "lucide-react";
import { FloatingWidget } from "./FloatingWidget";
import { useRegion } from "@/contexts/RegionContext";

interface WeatherData {
  temperature: number;
  humidity: number;
  wind_speed: number;
  condition: string;
  icon: string;
}

const iconMap: Record<string, React.ReactNode> = {
  sun: <Sun className="w-6 h-6 text-amber-400" />,
  cloud: <Cloud className="w-6 h-6 text-slate-400" />,
  "cloud-sun": <CloudSun className="w-6 h-6 text-amber-400" />,
  "cloud-rain": <CloudRain className="w-6 h-6 text-blue-400" />,
  "cloud-drizzle": <CloudDrizzle className="w-6 h-6 text-blue-300" />,
  "cloud-fog": <CloudFog className="w-6 h-6 text-slate-300" />,
  "cloud-lightning": <CloudLightning className="w-6 h-6 text-yellow-400" />,
  snowflake: <Snowflake className="w-6 h-6 text-cyan-300" />,
};

const WMO_CODES: Record<number, [string, string]> = {
  0: ["Clear", "sun"],
  1: ["Mainly Clear", "sun"],
  2: ["Partly Cloudy", "cloud-sun"],
  3: ["Overcast", "cloud"],
  45: ["Foggy", "cloud-fog"],
  48: ["Depositing Rime Fog", "cloud-fog"],
  51: ["Light Drizzle", "cloud-drizzle"],
  53: ["Moderate Drizzle", "cloud-drizzle"],
  55: ["Dense Drizzle", "cloud-drizzle"],
  61: ["Slight Rain", "cloud-rain"],
  63: ["Moderate Rain", "cloud-rain"],
  65: ["Heavy Rain", "cloud-rain"],
  71: ["Slight Snow", "snowflake"],
  73: ["Moderate Snow", "snowflake"],
  75: ["Heavy Snow", "snowflake"],
  80: ["Rain Showers", "cloud-rain"],
  81: ["Moderate Rain Showers", "cloud-rain"],
  82: ["Violent Rain Showers", "cloud-rain"],
  95: ["Thunderstorm", "cloud-lightning"],
  96: ["Thunderstorm with Hail", "cloud-lightning"],
  99: ["Thunderstorm with Heavy Hail", "cloud-lightning"],
};

export function WeatherWidget() {
  const { selectedRegion } = useRegion();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const lat = selectedRegion?.lat;
    const lng = selectedRegion?.lng;

    if (!lat || !lng) {
      setLoading(false);
      setWeather(null);
      return;
    }

    let cancelled = false;

    const fetchWeather = async () => {
      try {
        setLoading(true);
        const res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&timezone=auto`
        );
        if (!res.ok) throw new Error("Weather API failed");
        const data = await res.json();
        const current = data.current || {};
        const code = current.weather_code ?? 0;
        const [condition, icon] = WMO_CODES[code] || ["Unknown", "cloud"];

        if (!cancelled) {
          setWeather({
            temperature: current.temperature_2m ?? 0,
            humidity: current.relative_humidity_2m ?? 0,
            wind_speed: current.wind_speed_10m ?? 0,
            condition,
            icon,
          });
        }
      } catch (err) {
        console.error("Failed to fetch weather:", err);
        if (!cancelled) setWeather(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchWeather();
    const interval = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [selectedRegion?.id, selectedRegion?.lat, selectedRegion?.lng]);

  return (
    <FloatingWidget title="Weather" icon={<Cloud className="w-4 h-4" />} position="tl" defaultMinimized>
      <div className="space-y-3 min-w-[180px]">
        {loading ? (
          <div className="flex items-center gap-2 py-2">
            <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
            <span className="text-sm text-muted-foreground">Loading...</span>
          </div>
        ) : !weather ? (
          <div className="text-sm text-muted-foreground py-2">No data</div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div className="text-3xl">{iconMap[weather.icon] || iconMap.cloud}</div>
              <div>
                <div className="text-2xl font-bold text-foreground">{Math.round(weather.temperature)}°C</div>
                <div className="text-xs text-muted-foreground">{weather.condition}</div>
              </div>
            </div>
            {selectedRegion?.name && (
              <div className="text-xs text-cyan-400 font-medium">{selectedRegion.name}</div>
            )}
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Droplets className="w-3.5 h-3.5" />
                <span>{weather.humidity}%</span>
              </div>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Wind className="w-3.5 h-3.5" />
                <span>{weather.wind_speed} km/h</span>
              </div>
            </div>
          </>
        )}
      </div>
    </FloatingWidget>
  );
}
