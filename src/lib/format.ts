import { format, parseISO } from "date-fns";
import { tr } from "date-fns/locale";

export function formatMatchDate(date: string) {
  return format(parseISO(date), "d MMMM EEEE", { locale: tr });
}

export function formatShortDate(date: string) {
  return format(parseISO(date), "d MMM", { locale: tr });
}

export function formatDayName(date: string) {
  return format(parseISO(date), "EEE", { locale: tr });
}

export function formatTime(time: string) {
  return time.slice(0, 5);
}

/** Match start as an absolute Date (Türkiye is fixed at UTC+3). */
export function matchStart(date: string, time: string) {
  return new Date(`${date}T${formatTime(time)}:00+03:00`);
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toLocaleUpperCase("tr-TR"))
    .join("");
}
