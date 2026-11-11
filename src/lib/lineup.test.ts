import { describe, expect, it } from "vitest";
import { buildLineup, joinOutcome, type Signup, type Team } from "./lineup";

let n = 0;
function s(team: Team | null, sub = false): Signup {
  n += 1;
  return {
    id: `id-${n}`,
    match_id: "m",
    player_name: `Oyuncu ${n}`,
    team,
    position: null,
    is_substitute: sub,
    created_at: `2026-11-11T10:00:${String(n).padStart(2, "0")}Z`,
  };
}

describe("lineup rules", () => {
  it("splits a 14-player match into 7 per team and counts 12/14 filled", () => {
    const signups = [...Array.from({ length: 6 }, () => s("blue")), ...Array.from({ length: 6 }, () => s("red"))];
    const l = buildLineup(signups, 14);
    expect(l.perTeam).toBe(7);
    expect(l.filled).toBe(12);
    expect(l.free).toBe(2);
    expect(l.blueSlots).toHaveLength(7);
    expect(l.blueSlots.filter((x) => x === null)).toHaveLength(1);
  });

  it("sends a new player to the bench once both teams are full", () => {
    const signups = [...Array.from({ length: 7 }, () => s("blue")), ...Array.from({ length: 7 }, () => s("red"))];
    const l = buildLineup(signups, 14);
    expect(l.isFull).toBe(true);
    expect(joinOutcome(l, "blue")).toBe("bench");
  });

  it("blocks a full team while the other team still has room", () => {
    const signups = [...Array.from({ length: 7 }, () => s("blue")), s("red")];
    const l = buildLineup(signups, 14);
    expect(joinOutcome(l, "blue")).toBe("other-team");
    expect(joinOutcome(l, "red")).toBe("main");
  });

  it("keeps substitutes out of the main count, in arrival order", () => {
    const a = s("blue", true);
    const b = s(null, true);
    const l = buildLineup([b, s("red"), a], 14);
    expect(l.filled).toBe(1);
    expect(l.bench.map((x) => x.id)).toEqual([a.id, b.id]);
  });
});
