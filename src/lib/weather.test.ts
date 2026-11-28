import { describe, expect, it, vi, afterEach } from "vitest";
import { demoForecast, fetchWeather, parseWeatherTheme, playability, selectMatchWeather, WEATHER_CACHE_MS, WEATHER_LOCATION, weatherTheme } from "./weather";
import type { WeatherHour } from "./weather";

const hour: WeatherHour = { time: "2026-11-29T21:00", temperature: 18, feelsLike: 16, rain: 10, wind: 12, code: 0 };
afterEach(() => vi.unstubAllGlobals());
describe("maç saati tahmini", () => {
  it("şu anı değil maç tarihinin saatini seçer ve dört saati gösterir", () => {
    const hours = [19, 20, 21, 22, 23].map((h) => ({ ...hour, time: `2026-11-29T${h}:00`, temperature: h }));
    const selected = selectMatchWeather(hours, "2026-11-29", "21:30:00");
    expect(selected?.current.temperature).toBe(21);
    expect(selected?.nearby.map((h) => h.time)).toEqual(["2026-11-29T20:00", "2026-11-29T21:00", "2026-11-29T22:00", "2026-11-29T23:00"]);
  });
  it("tahmin aralığı dışında başka saate geçmez", () => {
    expect(selectMatchWeather([hour], "2026-12-20", "21:00")).toBeNull();
  });
  it("önbellek 15 dakikadır ve konum 41.04 / 28.90'dır", () => {
    expect(WEATHER_CACHE_MS).toBe(900000);
    expect(WEATHER_LOCATION).toEqual({ latitude: 41.04, longitude: 28.90 });
  });
  it("gece yarısındaki mini tahmin doğru tarihe geçer", () => {
    const forecast = demoForecast("rain", "2026-11-29", "00:30");
    expect(forecast.hours[0]?.time).toBe("2026-11-28T23:00");
    expect(selectMatchWeather(forecast.hours, "2026-11-29", "00:30")?.current.time).toBe("2026-11-29T00:00");
  });
});
describe("hava kuralları", () => {
  it("%30 altı yağış ve 30 km/s altı rüzgar oynamaya uygundur", () => {
    expect(playability({ ...hour, rain: 29, wind: 29 })).toBe("Oynamaya uygun");
  });
  it("%30-60 yağış dikkat gerektirir", () => {
    for (const rain of [30, 45, 60]) expect(playability({ ...hour, rain })).toBe("Dikkat");
  });
  it("30 üzeri rüzgar dikkat gerektirir", () => {
    expect(playability({ ...hour, wind: 31 })).toBe("Dikkat");
  });
  it("%60 üzeri yağış yağmur riskidir, rüzgardan önceliklidir", () => {
    expect(playability({ ...hour, rain: 61, wind: 40 })).toBe("Yağmur riski");
  });
  it.each([51, 56, 67, 80, 82])("%i yağmur kodudur", (code) => {
    expect(weatherTheme({ ...hour, code })).toBe("rain");
  });
  it.each([71, 77, 85, 86])("%i kar kodudur", (code) => {
    expect(weatherTheme({ ...hour, code })).toBe("snow");
  });
  it.each([95, 96, 99])("%i fırtına kodudur", (code) => {
    expect(weatherTheme({ ...hour, code })).toBe("storm");
  });
  it.each([45, 48])("%i sis kodudur", (code) => {
    expect(weatherTheme({ ...hour, code })).toBe("fog");
  });
  it("28 derece sıcak tema gösterir", () => {
    expect(weatherTheme({ ...hour, temperature: 28 })).toBe("hot");
  });
  it("5 derece yağışsız hava soğuk tema gösterir", () => {
    expect(weatherTheme({ ...hour, temperature: 5 })).toBe("cold");
  });
  it("yağış teması sıcaklık temasından önce gelir", () => {
    expect(weatherTheme({ ...hour, temperature: 3, code: 63 })).toBe("rain");
  });
  it("yalnızca istenen deneme temalarını kabul eder", () => {
    for (const theme of ["rain", "snow", "storm", "fog", "hot", "cold", "clear"]) expect(parseWeatherTheme(theme)).toBe(theme);
    expect(parseWeatherTheme("unknown")).toBeUndefined();
  });
});
describe("Open-Meteo", () => {
  it("saatlik verileri doğru alanlardan okur", async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ hourly: {
      time: [hour.time], temperature_2m: [18], apparent_temperature: [16], precipitation_probability: [10], windspeed_10m: [12], weathercode: [0],
    } }) });
    vi.stubGlobal("fetch", mock);
    expect((await fetchWeather()).hours).toEqual([hour]);
    expect(String(mock.mock.calls[0]?.[0])).toContain("timezone=Europe%2FIstanbul");
  });
  it("API hatasını boş veya yanlış tahminle örtmez", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    await expect(fetchWeather()).rejects.toThrow("Hava tahmini alınamadı");
  });
});