// Pure lineup helpers shared by the UI. The database enforces the same rules
// (see the join/rebalance functions); keep both in sync.

export type Team = "blue" | "red";
export type Position = "GK" | "DEF" | "MID" | "FWD";

export const POSITIONS: Position[] = ["GK", "DEF", "MID", "FWD"];
export const POSITION_LABEL: Record<Position, string> = {
  GK: "Kaleci",
  DEF: "Defans",
  MID: "Orta Saha",
  FWD: "Forvet",
};
export const POSITION_SHORT: Record<Position, string> = {
  GK: "KL",
  DEF: "DF",
  MID: "OS",
  FWD: "FV",
};

export interface Signup {
  id: string;
  match_id: string;
  player_name: string;
  team: Team | null;
  position: Position | null;
  is_substitute: boolean;
  created_at: string;
}

export interface Match {
  id: string;
  title: string;
  field_name: string;
  location: string | null;
  match_date: string; // YYYY-MM-DD
  match_time: string; // HH:MM[:SS]
  capacity: number;
  is_open: boolean;
  notes: string | null;
  blue_score: number | null;
  red_score: number | null;
  created_at: string;
}

export const TEAM_LABEL: Record<Team, string> = {
  blue: "1. Takım (Mavi)",
  red: "2. Takım (Kırmızı)",
};

export const TEAM_SHORT: Record<Team, string> = {
  blue: "Mavi",
  red: "Kırmızı",
};

export function perTeam(capacity: number) {
  return Math.floor(capacity / 2);
}

export function buildLineup(signups: Signup[], capacity: number) {
  const per = perTeam(capacity);
  const sorted = [...signups].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const blue = sorted.filter((s) => !s.is_substitute && s.team === "blue");
  const red = sorted.filter((s) => !s.is_substitute && s.team === "red");
  const bench = sorted.filter((s) => s.is_substitute);
  const filled = blue.length + red.length;
  return {
    perTeam: per,
    capacity,
    blue,
    red,
    bench,
    blueSlots: Array.from({ length: per }, (_, i) => blue[i] ?? null),
    redSlots: Array.from({ length: per }, (_, i) => red[i] ?? null),
    blueFree: Math.max(0, per - blue.length),
    redFree: Math.max(0, per - red.length),
    filled,
    free: Math.max(0, capacity - filled),
    isFull: filled >= per * 2,
  };
}

export type Lineup = ReturnType<typeof buildLineup>;

/** Where a new player picking `team` will land. */
export function joinOutcome(lineup: Lineup, team: Team): "main" | "other-team" | "bench" {
  const free = team === "blue" ? lineup.blueFree : lineup.redFree;
  const otherFree = team === "blue" ? lineup.redFree : lineup.blueFree;
  if (free > 0) return "main";
  if (otherFree > 0) return "other-team";
  return "bench";
}

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}
