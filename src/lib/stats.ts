// Pure rules for ratings, top scorers and fair team splits. The database enforces
// rating limits too (submit_ratings); these helpers drive the UI and admin tools.
import type { Position, Team } from "@/lib/lineup";

export const MIN_SCORE = 1;
export const MAX_SCORE = 10;

export interface RatingRow {
  player_id?: string | null;
  avatar_url?: string | null;
  player_name: string;
  avg_score: number;
  votes: number;
}

const key = (name: string) => name.trim().toLocaleLowerCase("tr-TR");

export type PlayerTier = "new" | "gold" | "silver" | "bronze";

/** Percentile bands use only players with at least five votes and an identity. */
export function playerTiers(rows: readonly RatingRow[]): ReadonlyMap<string, PlayerTier> {
  const tiers = new Map<string, PlayerTier>();
  const eligible = rows.filter((row) => row.player_id && row.votes >= 5)
    .sort((a, b) => b.avg_score - a.avg_score || (a.player_id ?? "").localeCompare(b.player_id ?? ""));
  for (const row of rows) {
    if (row.player_id) tiers.set(row.player_id, "new");
  }
  eligible.forEach((row, index) => {
    if (!row.player_id) return;
    const percentile = index / eligible.length;
    tiers.set(row.player_id, percentile < 0.2 ? "gold" : percentile < 0.6 ? "silver" : "bronze");
  });
  return tiers;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  current: number;
  target: number;
  earned: boolean;
  progress: number;
  detail?: string;
}

export interface AchievementPlayer {
  player_id?: string | null | undefined;
  player_name: string;
  goals: readonly GoalRow[];
  ratings: readonly (RatingRow & { motm?: number })[];
  participations: number;
}

/** Derived badges only: manual goals count toward totals, never toward a hat-trick. */
export function achievementsFor(player: AchievementPlayer): Achievement[] {
  const samePlayer = (row: { player_id?: string | null; player_name: string }) =>
    player.player_id ? row.player_id === player.player_id : !row.player_id && key(row.player_name) === key(player.player_name);
  const ownGoals = player.goals.filter(samePlayer);
  const totalGoals = ownGoals.reduce((sum, row) => sum + row.goals, 0);
  const perMatch = new Map<string, number>();
  for (const row of ownGoals) if (row.match_id) perMatch.set(row.match_id, (perMatch.get(row.match_id) ?? 0) + row.goals);
  const bestMatch = Math.max(0, ...perMatch.values());
  const rating = player.ratings.find(samePlayer);
  const votes = rating?.votes ?? 0;
  const average = rating?.avg_score ?? 0;
  const scorers = topScorers([...player.goals]);
  const leader = scorers[0];
  const isKing = !!leader && leader.goals > 0 && samePlayer(leader);
  const badge = (id: string, name: string, description: string, value: number, target: number): Achievement => ({
    id, name, description, current: Math.min(Math.max(0, value), target), target,
    earned: value >= target, progress: Math.min(100, Math.max(0, value / target * 100)),
  });
  const badges = [
    badge("first-goal", "İlk Gol", "Toplam 1 gol at.", totalGoals, 1),
    badge("hat-trick", "Hat-trick", "Tek bir maçta 3 gol at.", bestMatch, 3),
    badge("scorer", "Golcü", "Toplam 10 gole ulaş.", totalGoals, 10),
    badge("goal-machine", "Gol Makinesi", "Toplam 25 gole ulaş.", totalGoals, 25),
    badge("first-match", "İlk Maç", "1 maçın kadrosuna katıl.", player.participations, 1),
    badge("regular", "Müdavim", "5 maçın kadrosuna katıl.", player.participations, 5),
    badge("loyal", "Sadık", "10 maçın kadrosuna katıl.", player.participations, 10),
    badge("fixture", "Demirbaş", "25 maçın kadrosuna katıl.", player.participations, 25),
    badge("motm", "Maçın Adamı", "En az 1 kez Maçın Adamı seçil.", rating?.motm ?? 0, 1),
    {
      ...badge("popular", "Sevilen Oyuncu", "En az 5 oyla 8 ve üstü ortalama.", average, 8),
      earned: votes >= 5 && average >= 8,
      progress: Math.min(100, votes / 5 * 100, average / 8 * 100),
      detail: `${Math.min(votes, 5)}/5 oy · ${average.toFixed(1)}/8 ortalama`,
    },
    badge("goal-king", "Gol Kralı", "Gol Krallığı tablosunda 1. sıraya çık.", isKing ? 1 : 0, 1),
  ];
  return badges.sort((a, b) => Number(b.earned) - Number(a.earned));
}

/** Keep only valid 1–10 scores for players other than the rater. */
export function cleanRatings(rater: string, scores: Record<string, number | null | undefined>) {
  const out: Record<string, number> = {};
  for (const [name, score] of Object.entries(scores)) {
    if (key(name) === key(rater)) continue;
    if (typeof score !== "number" || !Number.isInteger(score)) continue;
    if (score < MIN_SCORE || score > MAX_SCORE) continue;
    out[name] = score;
  }
  return out;
}

/** Highest average wins; more votes breaks ties. */
export function manOfTheMatch(rows: RatingRow[]): RatingRow | null {
  const sorted = [...rows]
    .filter((r) => r.votes > 0)
    .sort((a, b) => b.avg_score - a.avg_score || b.votes - a.votes || a.player_name.localeCompare(b.player_name, "tr"));
  return sorted[0] ?? null;
}

export interface GoalRow {
  player_id?: string | null;
  avatar_url?: string | null;
  /** null = admin-added manual entry, not tied to a match */
  match_id: string | null;
  player_name: string;
  goals: number;
}

export interface ScorerRow {
  player_id?: string | null;
  avatar_url?: string | null;
  player_name: string;
  goals: number;
  matches: number;
}

/** Sum goals per player across matches, most goals first (fewer matches wins ties). */
export function topScorers(rows: GoalRow[]): ScorerRow[] {
  const map = new Map<string, { name: string; goals: number; matches: Set<string>; photo: Pick<ScorerRow, "player_id" | "avatar_url"> }>();
  for (const r of rows) {
    const k = r.player_id ?? key(r.player_name);
    const cur = map.get(k) ?? { name: r.player_name, goals: 0, matches: new Set<string>(), photo: { ...(r.player_id !== undefined ? { player_id: r.player_id } : {}), ...(r.avatar_url !== undefined ? { avatar_url: r.avatar_url } : {}) } };
    cur.goals += r.goals;
    if (r.match_id) cur.matches.add(r.match_id);
    map.set(k, cur);
  }
  return [...map.values()]
    .map((v) => ({ player_name: v.name, goals: v.goals, matches: v.matches.size, ...v.photo }))
    .sort((a, b) => b.goals - a.goals || a.matches - b.matches || a.player_name.localeCompare(b.player_name, "tr"));
}

export interface SplitPlayer {
  id: string;
  name: string;
  position: Position | null;
  rating: number;
}

const POSITION_ORDER: (Position | null)[] = ["GK", "DEF", "MID", "FWD", null];

/**
 * Fair split: every position is shared out evenly, team sizes differ by at most one,
 * then same-position swaps shrink the gap in total rating.
 */
export function fairSplit(players: SplitPlayer[]): Record<string, Team> {
  const teams: Record<Team, SplitPlayer[]> = { blue: [], red: [] };
  const sum = (t: Team) => teams[t].reduce((s, p) => s + p.rating, 0);
  const posCount = (t: Team, pos: Position | null) => teams[t].filter((p) => p.position === pos).length;

  for (const pos of POSITION_ORDER) {
    const group = players
      .filter((p) => p.position === pos)
      .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name, "tr"));
    for (const p of group) {
      const b = posCount("blue", pos);
      const r = posCount("red", pos);
      let pick: Team;
      if (b !== r) pick = b < r ? "blue" : "red";
      else if (teams.blue.length !== teams.red.length) pick = teams.blue.length < teams.red.length ? "blue" : "red";
      else pick = sum("blue") <= sum("red") ? "blue" : "red";
      teams[pick].push(p);
    }
  }

  // Improve rating balance with same-position swaps (keeps position and size balance).
  for (let guard = 0; guard < 50; guard++) {
    const gap = Math.abs(sum("blue") - sum("red"));
    let best: { i: number; j: number; gap: number } | null = null;
    teams.blue.forEach((a, i) =>
      teams.red.forEach((b, j) => {
        if (a.position !== b.position) return;
        const nb = sum("blue") - a.rating + b.rating;
        const nr = sum("red") - b.rating + a.rating;
        const g = Math.abs(nb - nr);
        if (g < gap - 1e-9 && (!best || g < best.gap)) best = { i, j, gap: g };
      }),
    );
    if (!best) break;
    const { i, j } = best;
    const a = teams.blue[i]!;
    teams.blue[i] = teams.red[j]!;
    teams.red[j] = a;
  }

  const out: Record<string, Team> = {};
  teams.blue.forEach((p) => (out[p.id] = "blue"));
  teams.red.forEach((p) => (out[p.id] = "red"));
  return out;
}

/** Goals can only be recorded once the match has kicked off (Türkiye time, UTC+3). */
export function goalsAllowed(date: string, time: string, now: number) {
  return now >= new Date(`${date}T${time.slice(0, 5)}:00+03:00`).getTime();
}
