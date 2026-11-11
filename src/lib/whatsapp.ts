import type { Lineup, Match } from "@/lib/lineup";
import { POSITION_SHORT, slotLabel } from "@/lib/lineup";
import type { GoalRow, RatingRow } from "@/lib/stats";
import { manOfTheMatch } from "@/lib/stats";
import { formatMatchDate, formatTime, matchStart } from "@/lib/format";

export function countdownText(date: string, time: string, now = Date.now()) {
  const diff = matchStart(date, time).getTime() - now;
  if (diff <= 0) return null;
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  return [d ? `${d} gün` : "", h ? `${h} saat` : "", d ? "" : `${m} dk`].filter(Boolean).join(" ");
}

/** WhatsApp-ready summary: squad, score, scorers, man of the match. Never includes payments. */
export function buildWhatsAppText(opts: {
  match: Match;
  lineup: Lineup;
  goals: GoalRow[];
  ratings: RatingRow[];
  url: string;
}) {
  const { match, lineup, goals, ratings, url } = opts;
  const name = (s: { player_name: string; position: string | null; slot: number | null; is_substitute: boolean }) => {
    const where = !s.is_substitute
      ? slotLabel(lineup.perTeam, s.slot)
      : s.position
        ? POSITION_SHORT[s.position as keyof typeof POSITION_SHORT]
        : null;
    return `${s.player_name}${where ? ` (${where})` : ""}`;
  };
  const lines: string[] = [];
  lines.push(`⚽ *${match.title.toLocaleUpperCase("tr-TR")}*`);
  lines.push(`📅 ${formatMatchDate(match.match_date)} · ⏰ ${formatTime(match.match_time)}`);
  lines.push(`📍 ${match.field_name}${match.location ? ` · ${match.location}` : ""}`);
  const left = countdownText(match.match_date, match.match_time);
  if (left) lines.push(`⏳ Maça ${left} kaldı`);
  if (match.blue_score !== null && match.red_score !== null) {
    lines.push("");
    lines.push(`🏁 *SKOR: 🔵 Mavi ${match.blue_score} - ${match.red_score} Kırmızı 🔴*`);
  }
  lines.push("");
  lines.push(`🔵 *Mavi Takım* (${lineup.blue.length}/${lineup.perTeam})`);
  lineup.blue.forEach((s, i) => lines.push(`${i + 1}. ${name(s)}`));
  if (lineup.blueFree) lines.push(`➕ ${lineup.blueFree} boş yer`);
  lines.push("");
  lines.push(`🔴 *Kırmızı Takım* (${lineup.red.length}/${lineup.perTeam})`);
  lineup.red.forEach((s, i) => lines.push(`${i + 1}. ${name(s)}`));
  if (lineup.redFree) lines.push(`➕ ${lineup.redFree} boş yer`);
  if (lineup.bench.length) {
    lines.push("");
    lines.push(`🪑 *Yedekler*`);
    lineup.bench.forEach((s, i) => lines.push(`${i + 1}. ${s.player_name}`));
  }
  if (goals.length) {
    lines.push("");
    lines.push(`🥅 *Goller:* ${[...goals].sort((a, b) => b.goals - a.goals).map((g) => `${g.player_name} ${g.goals}`).join(", ")}`);
  }
  const motm = manOfTheMatch(ratings);
  if (motm) lines.push(`⭐ *Maçın Adamı:* ${motm.player_name} (${motm.avg_score.toFixed(1)})`);
  lines.push("");
  lines.push(`🔗 ${url}`);
  return lines.join("\n");
}
