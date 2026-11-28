import { useQuery } from "@tanstack/react-query";
import { useHydrated } from "@tanstack/react-router";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronRight, Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, Droplets, Moon, Sun, Thermometer, Wind, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogDescription, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatMatchDate, formatTime } from "@/lib/format";
import { demoForecast, fetchWeather, parseWeatherTheme, playability, selectMatchWeather, WEATHER_CACHE_MS, WEATHER_LOCATION, weatherAdvice, weatherDescription, weatherTheme } from "@/lib/weather";
import type { WeatherHour } from "@/lib/weather";

function WeatherIcon({ hour, className }: { hour: WeatherHour; className?: string }) {
  const theme = weatherTheme(hour);
  const Icon = theme === "storm" ? CloudLightning : theme === "snow" ? CloudSnow : theme === "rain" ? CloudRain : theme === "fog" ? CloudFog : theme === "hot" ? Sun : theme === "cold" ? Thermometer : hour.code === 0 ? Moon : Cloud;
  return <Icon className={className} aria-hidden="true" />;
}

export function MatchWeather({ date, time, fieldName, preview }: { date: string; time: string; fieldName: string; preview: string }) {
  const hydrated = useHydrated();
  const theme = parseWeatherTheme(preview);
  const { data, isError } = useQuery({
    queryKey: theme ? ["weather-demo", theme, date, time] : ["match-weather", WEATHER_LOCATION],
    queryFn: ({ signal }) => theme ? Promise.resolve(demoForecast(theme, date, time)) : fetchWeather(signal),
    enabled: hydrated,
    staleTime: WEATHER_CACHE_MS,
    gcTime: WEATHER_CACHE_MS,
    refetchInterval: WEATHER_CACHE_MS,
    retry: false,
  });
  const forecast = data ? selectMatchWeather(data.hours, date, time) : null;
  if (!forecast || !data || isError) return null;
  const { current, nearby } = forecast;
  const badge = playability(current);
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="mt-3 h-auto w-full justify-start gap-2 border border-border bg-secondary/50 px-3 py-2 text-xs" aria-label="Maç saatindeki hava tahminini aç">
          <WeatherIcon hour={current} className="size-4 text-primary" />
          <span className="font-bold">{Math.round(current.temperature)}°</span>
          <span className="min-w-0 flex-1 truncate text-left text-muted-foreground">{weatherDescription(current)}</span>
          <span className="flex shrink-0 items-center gap-1 text-muted-foreground"><Droplets className="size-3" /> %{current.rain}</span>
          <ChevronRight className="size-3 text-primary" />
        </Button>
      </DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="bg-background/80" />
        <DialogPrimitive.Content className={`match-weather-dialog weather-${weatherTheme(current)}`}>
          <div className="weather-atmosphere" aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => <span key={i} />)}
          </div>
          <div className="weather-body">
            <div className="weather-heading">
              <div>
                <p className="weather-eyebrow">Maç saatinde hava</p>
                <DialogTitle className="weather-title">{fieldName}</DialogTitle>
              </div>
              <DialogClose asChild>
                <Button variant="ghost" size="icon" className="weather-close" aria-label="Hava penceresini kapat" title="Kapat"><X /></Button>
              </DialogClose>
            </div>
            <DialogDescription className="weather-date">{formatMatchDate(date)} · {formatTime(time)}</DialogDescription>
            <span className={`weather-badge ${badge === "Oynamaya uygun" ? "weather-safe" : "weather-caution"}`}>{badge}</span>
            <div className="weather-current">
              <div><p className="weather-temperature">{Math.round(current.temperature)}<span>°</span></p><p className="weather-condition">{weatherDescription(current)}</p></div>
              <WeatherIcon hour={current} className="weather-main-icon" />
            </div>
            <dl className="weather-metrics">
              <div><dt><Thermometer /> Hissedilen</dt><dd>{Math.round(current.feelsLike)}°</dd></div>
              <div><dt><Droplets /> Yağmur</dt><dd>%{current.rain}</dd></div>
              <div><dt><Wind /> Rüzgar</dt><dd>{Math.round(current.wind)} <small>km/s</small></dd></div>
            </dl>
            <p className="weather-section-label">Maç saati çevresinde</p>
            <ol className="weather-hours">
              {nearby.map((hour) => (
                <li key={hour.time} className={hour.time === current.time ? "weather-hour-selected" : ""} aria-current={hour.time === current.time ? "time" : undefined}>
                  <span>{hour.time.slice(11, 16)}</span>
                  <WeatherIcon hour={hour} />
                  <strong>{Math.round(hour.temperature)}°</strong>
                  <small>%{hour.rain}</small>
                  <span className="weather-hour-caption">{hour.time === current.time ? "Maç saati" : "\u00a0"}</span>
                </li>
              ))}
            </ol>
            <p className="weather-advice">{weatherAdvice(current)}</p>
            <p className="weather-updated">Son güncelleme {new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(data.updatedAt)} · {theme ? "Deneme tahmini" : "Open-Meteo"}</p>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}