import { formation, type Position, type Signup, type Team } from "./lineup";

export type RosterTarget = { team: Team; slot: number } | { team: "bench"; slot: null };
export interface RosterExpected { team: Team | null; slot: number | null; bench: boolean; occupant: string | null }

/** Exact placements only: never fill vacancies or promote unrelated substitutes. */
export function planRosterMove(rows: Signup[], id: string, target: RosterTarget, capacity: number, custom?: Position[] | null) {
  const source = rows.find((row) => row.id === id);
  if (!source) throw new Error("Oyuncu bulunamadı");
  const positions = custom ?? formation(Math.floor(capacity / 2));
  if (target.team !== "bench" && !positions[target.slot]) throw new Error("Geçersiz slot");
  const occupant = target.team === "bench" ? undefined : rows.find((row) => !row.is_substitute && row.team === target.team && row.slot === target.slot);
  const expected: RosterExpected = { team: source.team, slot: source.slot, bench: source.is_substitute, occupant: occupant?.id ?? null };
  if (occupant?.id === id || (target.team === "bench" && source.is_substitute)) return { rows, expected };
  const next = rows.map((row): Signup => {
    if (row.id === id) {
      if (target.team === "bench") return { ...row, is_substitute: true, slot: null };
      return { ...row, team: target.team, slot: target.slot, is_substitute: false, position: positions[target.slot] ?? null };
    }
    if (row.id === occupant?.id) {
      if (source.is_substitute) return { ...row, is_substitute: true, slot: null };
      return { ...row, team: source.team, slot: source.slot, is_substitute: false, position: source.slot === null ? row.position : positions[source.slot] ?? null };
    }
    return row;
  });
  return { rows: next, expected };
}

export function benchAll(rows: Signup[]) {
  return rows.map((row) => row.is_substitute && row.slot === null ? row : { ...row, is_substitute: true, slot: null });
}