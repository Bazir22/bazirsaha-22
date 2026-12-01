import { describe, expect, it } from "vitest";
import { benchAll, planRosterMove } from "./manual-roster";
import type { Signup } from "./lineup";

const rows: Signup[] = [
  { id: "a", match_id: "m", player_name: "Ali", team: "blue", slot: 1, position: "DEF", is_substitute: false, created_at: "1" },
  { id: "b", match_id: "m", player_name: "Can", team: "red", slot: 4, position: "MID", is_substitute: false, created_at: "2" },
  { id: "c", match_id: "m", player_name: "Efe", team: "blue", slot: null, position: "FWD", is_substitute: true, created_at: "3" },
  { id: "d", match_id: "m", player_name: "Veli", team: "red", slot: 0, position: "GK", is_substitute: false, created_at: "4" },
];
const placements = (list: Signup[]) => list.map(({ id, team, slot, is_substitute }) => ({ id, team, slot, is_substitute }));
describe("manual roster rules", () => {
  it("swaps two occupied slots and affects only those two players", () => {
    const next = planRosterMove(rows, "a", { team: "red", slot: 4 }, 14);
    expect(next.rows[0]).toMatchObject({ team: "red", slot: 4, position: "MID" });
    expect(next.rows[1]).toMatchObject({ team: "blue", slot: 1, position: "DEF" });
    expect(next.rows[2]).toBe(rows[2]); expect(next.rows[3]).toBe(rows[3]);
    expect(next.expected).toEqual({ team: "blue", slot: 1, bench: false, occupant: "b" });
  });
  it("demotes the occupant when a substitute takes an occupied slot", () => {
    const next = planRosterMove(rows, "c", { team: "red", slot: 4 }, 14).rows;
    expect(next[2]).toMatchObject({ team: "red", slot: 4, is_substitute: false });
    expect(next[1]).toMatchObject({ slot: null, is_substitute: true });
    expect(next[0]).toBe(rows[0]); expect(next[3]).toBe(rows[3]);
  });
  it("moves just one player to an empty slot", () => {
    const next = planRosterMove(rows, "a", { team: "blue", slot: 6 }, 14).rows;
    expect(next[0]).toMatchObject({ team: "blue", slot: 6, position: "FWD" });
    expect(next.slice(1)).toEqual(rows.slice(1));
  });
  it("moves a main player to bench without promoting anyone into the vacancy", () => {
    const next = planRosterMove(rows, "a", { team: "bench", slot: null }, 14).rows;
    expect(next[0]).toMatchObject({ slot: null, is_substitute: true });
    expect(next.slice(1)).toEqual(rows.slice(1));
    expect(next.filter((row) => !row.is_substitute && row.team === "blue" && row.slot === 1)).toEqual([]);
  });
  it("bench-all keeps every player on bench until individually moved", () => {
    const all = benchAll(rows);
    expect(all.filter((row) => !row.is_substitute)).toHaveLength(0);
    expect(all.map((row) => row.slot)).toEqual([null, null, null, null]);
    const next = planRosterMove(all, "a", { team: "blue", slot: 0 }, 14).rows;
    expect(next.filter((row) => !row.is_substitute).map((row) => row.id)).toEqual(["a"]);
  });
  it("never duplicates players or occupied slots across successive moves", () => {
    let next = planRosterMove(rows, "a", { team: "red", slot: 4 }, 14).rows;
    next = planRosterMove(next, "c", { team: "red", slot: 4 }, 14).rows;
    expect(new Set(next.map((row) => row.id)).size).toBe(4);
    const slots = next.filter((row) => !row.is_substitute).map((row) => `${row.team}:${row.slot}`);
    expect(new Set(slots).size).toBe(slots.length);
  });
  it("dropping on the same slot is a no-op", () => {
    expect(planRosterMove(rows, "a", { team: "blue", slot: 1 }, 14).rows).toBe(rows);
  });
  it("rejects out-of-capacity slots without changing the original roster", () => {
    const before = placements(rows);
    expect(() => planRosterMove(rows, "a", { team: "red", slot: 7 }, 14)).toThrow("Geçersiz slot");
    expect(placements(rows)).toEqual(before);
  });
});