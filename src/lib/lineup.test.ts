import { describe, expect, it } from "vitest";
import { buildLineup, formation, formationLines, joinOutcome, lineForViewer, type Signup, type Team } from "./lineup";

let n = 0;
function s(team: Team | null, slot: number | null, sub = false): Signup {
  n += 1;
  return {
    id: `id-${n}`,
    match_id: "m",
    player_name: `Oyuncu ${n}`,
    team,
    position: null,
    slot,
    is_substitute: sub,
    created_at: `2026-11-11T10:00:${String(n).padStart(2, "0")}Z`,
  };
}

describe("formation", () => {
  it("lines up 7-a-side as 1 goalkeeper, 2 defenders, 3 midfielders, 1 forward", () => {
    expect(formation(7)).toEqual(["GK", "DEF", "DEF", "MID", "MID", "MID", "FWD"]);
    const lines = formationLines(7);
    expect(lines.map((l) => l.length)).toEqual([1, 2, 3, 1]);
    expect(lines[0]![0]!.label).toBe("Kaleci");
    expect(lines[1]!.map((x) => x.label)).toEqual(["Sol Bek", "Sağ Bek"]);
  });

  it("always puts the goalkeeper in slot 0 alone on its line", () => {
    for (let per = 1; per <= 20; per++) {
      expect(formation(per)).toHaveLength(per);
      expect(formation(per)[0]).toBe("GK");
      expect(formation(per).filter((p) => p === "GK")).toHaveLength(1);
    }
  });
});

describe("lineup rules", () => {
  it("shows a player in the exact slot they picked, not the next free one from the left", () => {
    const rightBack = s("blue", 2);
    const l = buildLineup([rightBack], 14);
    expect(l.blueSlots[1]).toBeNull();
    expect(l.blueSlots[2]?.id).toBe(rightBack.id);
  });

  it("splits a 14-player match into 7 per team and counts 12/14 filled", () => {
    const signups = [...[0, 1, 2, 3, 4, 5].map((i) => s("blue", i)), ...[0, 1, 2, 3, 4, 5].map((i) => s("red", i))];
    const l = buildLineup(signups, 14);
    expect(l.perTeam).toBe(7);
    expect(l.filled).toBe(12);
    expect(l.free).toBe(2);
    expect(l.blueSlots.filter((x) => x === null)).toHaveLength(1);
  });

  it("sends a new player to the bench once both teams are full", () => {
    const signups = [...[0, 1, 2, 3, 4, 5, 6].map((i) => s("blue", i)), ...[0, 1, 2, 3, 4, 5, 6].map((i) => s("red", i))];
    const l = buildLineup(signups, 14);
    expect(l.isFull).toBe(true);
    expect(joinOutcome(l, "blue", "MID")).toBe("bench");
  });

  it("blocks a position that is full in the chosen team but open in the other", () => {
    const l = buildLineup([s("blue", 0)], 14);
    expect(joinOutcome(l, "blue", "GK")).toBe("other-team");
    expect(joinOutcome(l, "red", "GK")).toBe("main");
  });

  it("keeps substitutes out of the main count, in arrival order", () => {
    const a = s("blue", null, true);
    const b = s(null, null, true);
    const l = buildLineup([b, s("red", 0), a], 14);
    expect(l.filled).toBe(1);
    expect(l.bench.map((x) => x.id)).toEqual([a.id, b.id]);
  });
});

describe("lineForViewer", () => {
  const mids = formationLines(7)[2]!;
  it("keeps red's left wing on the viewer's left (red attacks up the screen)", () => {
    expect(lineForViewer("red", mids).map((x) => x.label)).toEqual(["Sol Kanat", "Orta Saha", "Sağ Kanat"]);
  });
  it("mirrors blue so its left wing sits on the viewer's right (blue attacks down the screen)", () => {
    expect(lineForViewer("blue", mids).map((x) => x.label)).toEqual(["Sağ Kanat", "Orta Saha", "Sol Kanat"]);
    expect(lineForViewer("blue", formationLines(7)[1]!).map((x) => x.label)).toEqual(["Sağ Bek", "Sol Bek"]);
  });
});
