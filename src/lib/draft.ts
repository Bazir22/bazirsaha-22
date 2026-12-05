import { POSITIONS, type Position, type Team } from "./lineup";

export type Preference = Position | "ANY";
export type DraftStatus = "setup" | "preferences" | "coin" | "drafting" | "completed" | "cancelled";
export interface DraftPlayer { id: string; player_id?: string | null; avatar_url?: string | null; name: string; preference: Preference; team: Team | null; slot: number | null; captain: boolean }
export interface DraftState {
  match_id: string;
  status: DraftStatus;
  slots: Position[];
  preference_seconds: number;
  deadline: string | null;
  first_team: Team | null;
  turn_team: Team | null;
  position_index: number;
  revision: number;
  players: DraftPlayer[];
}
export const DEFAULT_DRAFT_COUNTS: Record<Position, number> = { GK: 1, DEF: 2, MID: 2, FWD: 2 };
export function draftSlots(counts: Record<Position, number>) {
  return POSITIONS.flatMap((position) => Array<Position>(counts[position]).fill(position));
}
export function preferenceRank(preference: Preference, position: Position) {
  return preference === position ? 0 : preference === "ANY" ? 1 : 2;
}
export function draftPool(state: DraftState) {
  const position = POSITIONS[state.position_index] ?? "GK";
  return state.players.filter((player) => player.team === null).sort((a, b) => preferenceRank(a.preference, position) - preferenceRank(b.preference, position) || a.name.localeCompare(b.name, "tr"));
}
export function secondsLeft(deadline: string | null, now: number) {
  return deadline ? Math.max(0, Math.ceil((Date.parse(deadline) - now) / 1000)) : 0;
}