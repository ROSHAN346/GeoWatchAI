"use client";

import { useState, useEffect } from "react";
import {
  Box,
  Stack,
  Typography,
  Divider,
  CircularProgress,
} from "@mui/material";
import CloudRoundedIcon from "@mui/icons-material/CloudRounded";
import WbSunnyRoundedIcon from "@mui/icons-material/WbSunnyRounded";
import ThunderstormRoundedIcon from "@mui/icons-material/ThunderstormRounded";
import AcUnitRoundedIcon from "@mui/icons-material/AcUnitRounded";
import OpacityRoundedIcon from "@mui/icons-material/OpacityRounded";
import AirRoundedIcon from "@mui/icons-material/AirRounded";
import { FloatingWidget } from "./FloatingWidget";
import { useRegion } from "@/contexts/RegionContext";

interface WeatherData {
  temperature: number;
  humidity: number;
  wind_speed: number;
  condition: string;
  icon: string;
}

function iconFor(key: string) {
  switch (key) {
    case "sun":
    case "cloud-sun":
      return <WbSunnyRoundedIcon sx={{ fontSize: 28, color: "warning.main" }} />;
    case "cloud":
      return <CloudRoundedIcon sx={{ fontSize: 28, color: "text.secondary" }} />;
    case "cloud-rain":
      return <OpacityRoundedIcon sx={{ fontSize: 28, color: "primary.main" }} />;
    case "cloud-lightning":
      return <ThunderstormRoundedIcon sx={{ fontSize: 28, color: "warning.main" }} />;
    case "snowflake":
      return <AcUnitRoundedIcon sx={{ fontSize: 28, color: "primary.light" }} />;
    default:
      return <CloudRoundedIcon sx={{ fontSize: 28, color: "text.secondary" }} />;
  }
}

function decode(code: number): { condition: string; icon: string } {
  if (code === 0) return { condition: "Clear", icon: "sun" };
  if (code === 1) return { condition: "Mainly Clear", icon: "sun" };
  if (code === 2) return { condition: "Partly Cloudy", icon: "cloud-sun" };
  if (code === 3) return { condition: "Overcast", icon: "cloud" };
  if (code === 45 || code === 48) return { condition: "Foggy", icon: "cloud" };
  if (code >= 51 && code <= 55) return { condition: "Drizzle", icon: "cloud-rain" };
  if (code >= 61 && code <= 65) return { condition: "Rain", icon: "cloud-rain" };
  if (code >= 71 && code <= 75) return { condition: "Snow", icon: "snowflake" };
  if (code >= 80 && code <= 82) return { condition: "Rain Showers", icon: "cloud-rain" };
  if (code >= 95 && code <= 99) return { condition: "Thunderstorm", icon: "cloud-lightning" };
  return { condition: "Unknown", icon: "cloud" };
}

export function WeatherWidget({ embedded = false }: { embedded?: boolean }) {
  const { selectedRegion } = useRegion();
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const lat = selectedRegion?.lat;
    const lng = selectedRegion?.lng;
    let cancelled = false;
    if (!lat || !lng) {
      const t = setTimeout(() => {
        if (!cancelled) {
          setLoading(false);
          setWeather(null);
        }
      }, 0);
      return () => {
        cancelled = true;
        clearTimeout(t);
      };
    }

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
        const { condition, icon } = decode(code);
        if (!cancelled) {
          setWeather({
            temperature: current.temperature_2m ?? 0,
            humidity: current.relative_humidity_2m ?? 0,
            wind_speed: current.wind_speed_10m ?? 0,
            condition,
            icon,
          });
        }
      } catch {
        if (!cancelled) setWeather(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchWeather();
    const id = setInterval(fetchWeather, 30 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [selectedRegion?.id, selectedRegion?.lat, selectedRegion?.lng]);

  return (
    <FloatingWidget
      title="Weather"
      icon={<CloudRoundedIcon sx={{ fontSize: 15 }} />}
      position={embedded ? "inline" : "tl"}
      defaultMinimized
    >
      {loading ? (
        <Stack direction="row" alignItems="center" gap={1} py={0.5}>
          <CircularProgress size={14} thickness={4} />
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            Loading…
          </Typography>
        </Stack>
      ) : !weather ? (
        <Typography variant="caption" sx={{ color: "text.secondary", py: 0.5, display: "block" }}>
          No weather data for this region.
        </Typography>
      ) : (
        <Stack gap={1}>
          <Stack direction="row" alignItems="center" gap={1.25}>
            <Box>{iconFor(weather.icon)}</Box>
            <Stack>
              <Typography
                variant="h6"
                sx={{
                  fontWeight: 800,
                  color: "text.primary",
                  letterSpacing: "-0.02em",
                  lineHeight: 1.05,
                }}
              >
                {Math.round(weather.temperature)}°C
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.66rem" }}>
                {weather.condition}
              </Typography>
            </Stack>
          </Stack>
          {selectedRegion?.name && (
            <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 700, fontSize: "0.64rem" }}>
              {selectedRegion.name}
            </Typography>
          )}
          <Divider />
          <Stack direction="row" gap={1.5}>
            <Stack direction="row" alignItems="center" gap={0.5}>
              <OpacityRoundedIcon sx={{ fontSize: 13, color: "primary.main" }} />
              <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.64rem" }}>
                <Typography component="span" sx={{ fontWeight: 700, color: "text.primary", fontSize: "0.64rem" }}>
                  {weather.humidity}%
                </Typography>{" "}
                humid
              </Typography>
            </Stack>
            <Stack direction="row" alignItems="center" gap={0.5}>
              <AirRoundedIcon sx={{ fontSize: 13, color: "info.main" }} />
              <Typography variant="caption" sx={{ color: "text.secondary", fontSize: "0.64rem" }}>
                <Typography component="span" sx={{ fontWeight: 700, color: "text.primary", fontSize: "0.64rem" }}>
                  {weather.wind_speed} km/h
                </Typography>
              </Typography>
            </Stack>
          </Stack>
        </Stack>
      )}
    </FloatingWidget>
  );
}
