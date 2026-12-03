import { describe, expect, it } from "vitest";
import { DEFAULT_DRAFT_COUNTS, draftSlots, draftPool, preferenceRank, secondsLeft, type DraftState } from "./draft";
const state: DraftState = { match_id: "match", status: "drafting", slots: draftSlots(DEFAULT_DRAFT_COUNTS), preference_seconds: 120, deadline: null, first_team: "blue", turn_team: "blue", position_index: 0, revision: 1, players: [
  { id: "a", name: "Kaleci", preference: "GK", captain: false, team: null, slot: null },
  { id: "b", name: "Esnek", preference: "ANY", captain: false, team: null, slot: null },
  { id: "c", name: "Forvet", preference: "FWD", captain: false, team: null, slot: null },
  { id: "d", name: "Kaptan", preference: "GK", captain: true, team: "blue", slot: 0 },
] };
describe("draft rules", () => {
  it("defaults to seven players including one goalkeeper", () => { expect(draftSlots(DEFAULT_DRAFT_COUNTS)).toEqual(["GK", "DEF", "DEF", "MID", "MID", "FWD", "FWD"]); });
  it("orders by requested position, flexible, then other positions", () => { expect(draftPool(state).map(p => p.id)).toEqual(["a", "b", "c"]); });
  it("never puts a picked player back in the pool", () => { expect(draftPool({ ...state, players: state.players.map(p => p.id === "a" ? { ...p, team: "red", slot: 0 } : p) }).map(p => p.id)).toEqual(["b", "c"]); });
  it("changes preferred pool with the active position", () => { expect(draftPool({ ...state, position_index: 3 }).map(p => p.id)).toEqual(["c", "b", "a"]); });
  it("supports zero count positions", () => { expect(draftSlots({ GK: 1, DEF: 0, MID: 1, FWD: 0 })).toEqual(["GK", "MID"]); });
  it("has a 30 second pick timer", () => { expect(secondsLeft("2026-12-03T05:00:30Z", Date.parse("2026-12-03T05:00:00Z"))).toBe(30); });
  it("expired timer stays at zero", () => { expect(secondsLeft("2026-12-03T05:00:30Z", Date.parse("2026-12-03T05:01:00Z"))).toBe(0); });
  it("setup without deadline has no countdown", () => { expect(secondsLeft(null, 0)).toBe(0); });
  it("flexible preference outranks a different position", () => { expect(preferenceRank("ANY", "DEF")).toBeLessThan(preferenceRank("FWD", "DEF")); });
});
