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
  slot: number | null;
  is_substitute: boolean;
  created_at: string;
  avatar_url?: string | null;
  player_id?: string | null;
}

export interface Match {
  id: string;
  title: string;
  field_name: string;
  location: string | null;
  match_date: string; // YYYY-MM-DD
  match_time: string; // HH:MM[:SS]
  capacity: number;
  formation_slots?: Position[] | null;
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

/** Positions per slot for a team of `per` players. Mirrors SQL `formation()`; slot 0 is always the goalkeeper. */
export function formation(per: number): Position[] {
  const table: Record<number, Position[]> = {
    1: ["GK"],
    2: ["GK", "FWD"],
    3: ["GK", "DEF", "FWD"],
    4: ["GK", "DEF", "MID", "FWD"],
    5: ["GK", "DEF", "DEF", "MID", "FWD"],
    6: ["GK", "DEF", "DEF", "MID", "MID", "FWD"],
    7: ["GK", "DEF", "DEF", "MID", "MID", "MID", "FWD"],
    8: ["GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "FWD"],
    9: ["GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "FWD", "FWD"],
    10: ["GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "FWD", "FWD"],
  };
  if (per <= 0) return [];
  const known = table[per];
  if (known) return known;
  return [...(["GK", "DEF", "DEF", "DEF", "DEF", "MID", "MID", "MID", "MID", "FWD", "FWD"] as Position[]), ...Array<Position>(per - 11).fill("MID")];
}

const LINE_NAMES: Record<Exclude<Position, "GK">, Record<number, string[]>> = {
  DEF: { 1: ["Defans"], 2: ["Sol Bek", "Sağ Bek"], 3: ["Sol Bek", "Stoper", "Sağ Bek"], 4: ["Sol Bek", "Sol Stoper", "Sağ Stoper", "Sağ Bek"] },
  MID: {
    1: ["Orta Saha"],
    2: ["Sol Orta", "Sağ Orta"],
    3: ["Sol Kanat", "Orta Saha", "Sağ Kanat"],
    4: ["Sol Kanat", "Sol Orta", "Sağ Orta", "Sağ Kanat"],
  },
  FWD: { 1: ["Forvet"], 2: ["Sol Forvet", "Sağ Forvet"] },
};

export interface FormationSlot {
  index: number;
  position: Position;
  label: string;
}

/** Formation lines from own goal outward: [GK], [DEF…], [MID…], [FWD…], each left → right. */
export function formationLines(per: number, custom?: Position[] | null): FormationSlot[][] {
  const f = custom?.length === per ? custom : formation(per);
  const lines: FormationSlot[][] = [];
  for (const pos of POSITIONS) {
    const idx = f.map((p, i) => (p === pos ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) continue;
    const names = pos === "GK" ? ["Kaleci"] : (LINE_NAMES[pos][idx.length] ?? idx.map(() => POSITION_LABEL[pos]));
    lines.push(idx.map((index, k) => ({ index, position: pos, label: names[k] ?? POSITION_LABEL[pos] })));
  }
  return lines;
}

/**
 * Screen order (viewer's left → right) of one formation line.
 * Red attacks up the screen, so its left is the viewer's left. Blue attacks down,
 * facing the viewer, so its left/right are mirrored on screen.
 */
export function lineForViewer<T>(team: Team, line: T[]): T[] {
  return team === "blue" ? [...line].reverse() : line;
}

export function slotLabel(per: number, slot: number | null, custom?: Position[] | null) {
  if (slot === null) return null;
  return formationLines(per, custom).flat().find((s) => s.index === slot)?.label ?? null;
}

export function buildLineup(signups: Signup[], capacity: number, custom?: Position[] | null) {
  const per = perTeam(capacity);
  const sorted = [...signups].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const place = (team: Team) => {
    const main = sorted.filter((s) => !s.is_substitute && s.team === team);
    const slots: (Signup | null)[] = Array.from({ length: per }, () => null);
    const loose: Signup[] = [];
    for (const s of main) {
      if (s.slot !== null && s.slot >= 0 && s.slot < per && !slots[s.slot]) slots[s.slot] = s;
      else loose.push(s);
    }
    // Legacy rows without a slot: show them in remaining free spots.
    for (const s of loose) {
      const free = slots.indexOf(null);
      if (free >= 0) slots[free] = s;
    }
    const ordered = slots.filter((x): x is Signup => !!x);
    return { slots, ordered };
  };
  const b = place("blue");
  const r = place("red");
  const bench = sorted.filter((s) => s.is_substitute);
  const filled = b.ordered.length + r.ordered.length;
  return {
    perTeam: per,
    formation: custom?.length === per ? custom : formation(per),
    capacity,
    blue: b.ordered,
    red: r.ordered,
    bench,
    blueSlots: b.slots,
    redSlots: r.slots,
    blueFree: Math.max(0, per - b.ordered.length),
    redFree: Math.max(0, per - r.ordered.length),
    filled,
    free: Math.max(0, capacity - filled),
    isFull: filled >= per * 2,
  };
}

export type Lineup = ReturnType<typeof buildLineup>;

/** Free slots of one position in a team. */
export function freeOfPosition(lineup: Lineup, team: Team, position: Position) {
  const f = lineup.formation;
  const slots = team === "blue" ? lineup.blueSlots : lineup.redSlots;
  return slots.filter((s, i) => !s && f[i] === position).length;
}

/** Where a new player picking `team` + `position` will land (mirrors SQL `_join`). */
export function joinOutcome(
  lineup: Lineup,
  team: Team,
  position: Position | null,
): "main" | "position-full" | "other-team" | "bench" {
  if (lineup.isFull) return "bench";
  if (!position) return (team === "blue" ? lineup.blueFree : lineup.redFree) > 0 ? "main" : "other-team";
  if (freeOfPosition(lineup, team, position) > 0) return "main";
  const other: Team = team === "blue" ? "red" : "blue";
  if (freeOfPosition(lineup, other, position) > 0) return "other-team";
  return "position-full";
}

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}
