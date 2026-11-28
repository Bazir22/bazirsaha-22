import { z } from "zod";

// Kayalar Halısaha, Bayrampaşa: konum değişikliği yalnızca buradan yapılır.
export const WEATHER_LOCATION = { latitude: 41.04, longitude: 28.90 };
export const WEATHER_CACHE_MS = 15 * 60 * 1000;
export const weatherThemes = ["rain", "snow", "storm", "fog", "hot", "cold", "clear"] as const;
export type WeatherTheme = (typeof weatherThemes)[number];
export type WeatherHour = {
  time: string;
  temperature: number;
  feelsLike: number;
  rain: number;
  wind: number;
  code: number;
};
export type WeatherForecast = { hours: WeatherHour[]; updatedAt: number };

const forecastSchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number().nullable()),
    apparent_temperature: z.array(z.number().nullable()),
    precipitation_probability: z.array(z.number().nullable()),
    windspeed_10m: z.array(z.number().nullable()),
    weathercode: z.array(z.number().nullable()),
  }),
});

export async function fetchWeather(signal?: AbortSignal): Promise<WeatherForecast> {
  const params = new URLSearchParams({
    latitude: String(WEATHER_LOCATION.latitude), longitude: String(WEATHER_LOCATION.longitude),
    hourly: "temperature_2m,apparent_temperature,precipitation_probability,windspeed_10m,weathercode",
    timezone: "Europe/Istanbul", forecast_days: "16",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, signal ? { signal } : {});
  if (!response.ok) throw new Error("Hava tahmini alınamadı");
  const { hourly } = forecastSchema.parse(await response.json());
  const hours: WeatherHour[] = [];
  hourly.time.forEach((time, i) => {
    const temperature = hourly.temperature_2m[i];
    const feelsLike = hourly.apparent_temperature[i];
    const rain = hourly.precipitation_probability[i];
    const wind = hourly.windspeed_10m[i];
    const code = hourly.weathercode[i];
    if (temperature == null || feelsLike == null || rain == null || wind == null || code == null) return;
    hours.push({ time, temperature, feelsLike, rain, wind, code });
  });
  return { hours, updatedAt: Date.now() };
}

export function selectMatchWeather(hours: WeatherHour[], date: string, time: string) {
  const key = `${date}T${time.slice(0, 2)}:00`;
  const index = hours.findIndex((hour) => hour.time === key);
  const current = hours[index];
  if (!current) return null; // Tahmin aralığı dışındaysa bugünün havasına düşme.
  const start = Math.max(0, Math.min(index - 1, hours.length - 4));
  return { current, nearby: hours.slice(start, start + 4) };
}

export function weatherTheme(hour: WeatherHour): WeatherTheme {
  if (hour.code >= 95 && hour.code <= 99) return "storm";
  if ((hour.code >= 71 && hour.code <= 77) || (hour.code >= 85 && hour.code <= 86)) return "snow";
  if ((hour.code >= 51 && hour.code <= 67) || (hour.code >= 80 && hour.code <= 82)) return "rain";
  if (hour.code >= 45 && hour.code <= 48) return "fog";
  if (hour.temperature >= 28) return "hot";
  if (hour.temperature <= 5) return "cold";
  return "clear";
}

export function weatherDescription(hour: WeatherHour) {
  const theme = weatherTheme(hour);
  if (theme === "storm") return "Gök gürültülü fırtına";
  if (theme === "snow") return "Kar yağışlı";
  if (theme === "rain") return "Yağmurlu";
  if (theme === "fog") return "Sisli";
  return hour.code === 0 ? "Açık" : hour.code === 1 ? "Az bulutlu" : hour.code === 2 ? "Parçalı bulutlu" : "Bulutlu";
}

export function playability(hour: WeatherHour) {
  if (hour.rain > 60) return "Yağmur riski";
  if (hour.rain >= 30 || hour.wind >= 30) return "Dikkat";
  return "Oynamaya uygun";
}

export function weatherAdvice(hour: WeatherHour) {
  const theme = weatherTheme(hour);
  if (theme === "storm") return "Şimşek varsa sahaya çıkma";
  if (theme === "snow") return "Kalın giyin";
  if (theme === "rain" || hour.rain > 60) return "Yağmurluk ve yedek forma al";
  if (hour.temperature <= 5) return "Kalın giyin";
  if (hour.temperature >= 28) return "Su almayı unutma";
  if (hour.wind >= 30) return "Rüzgara karşı hazırlıklı ol";
  return "Formanı al, sahada görüşürüz";
}

export function parseWeatherTheme(value: string): WeatherTheme | undefined {
  return weatherThemes.find((theme) => theme === value);
}

export function demoForecast(theme: WeatherTheme, date: string, time: string): WeatherForecast {
  const presets: Record<WeatherTheme, Omit<WeatherHour, "time">> = {
    rain: { temperature: 12, feelsLike: 10, rain: 80, wind: 18, code: 63 },
    snow: { temperature: -1, feelsLike: -5, rain: 75, wind: 15, code: 73 },
    storm: { temperature: 14, feelsLike: 11, rain: 95, wind: 42, code: 95 },
    fog: { temperature: 9, feelsLike: 7, rain: 15, wind: 4, code: 45 },
    hot: { temperature: 32, feelsLike: 34, rain: 5, wind: 8, code: 0 },
    cold: { temperature: 3, feelsLike: 0, rain: 5, wind: 12, code: 0 },
    clear: { temperature: 18, feelsLike: 17, rain: 10, wind: 9, code: 1 },
  };
  const start = new Date(`${date}T${time.slice(0, 2)}:00:00+03:00`).getTime();
  const hours = [-1, 0, 1, 2].map((offset) => ({
    ...presets[theme],
    time: new Date(start + offset * 3600000 + 3 * 3600000).toISOString().slice(0, 16),
    temperature: presets[theme].temperature + (offset === 0 ? 0 : offset),
  }));
  return { hours, updatedAt: Date.now() };
}