import { describe, expect, it } from "vitest";
import { cleanRatings, fairSplit, goalsAllowed, manOfTheMatch, playerTiers, topScorers, type SplitPlayer } from "./stats";

describe("player tiers", () => {
  it("keeps players with fewer than 3 votes new and out of percentile bands", () => {
    const tiers = playerTiers([
      { player_id: "new", player_name: "Yeni", avg_score: 10, votes: 2 },
      { player_id: "rated", player_name: "Oyuncu", avg_score: 5, votes: 3 },
    ]);
    expect(tiers.get("new")).toBe("new");
    expect(tiers.get("rated")).toBe("gold");
  });

  it("assigns the top 20%, next 40%, and remaining 40% by average", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ player_id: String(i), player_name: String(i), avg_score: 10 - i, votes: 3 }));
    const tiers = playerTiers([...rows].reverse());
    expect(rows.map((row) => tiers.get(row.player_id))).toEqual([
      "gold", "gold", "silver", "silver", "silver", "silver", "bronze", "bronze", "bronze", "bronze",
    ]);
  });
});

describe("player ratings", () => {
  it("drops the rater's own score and anything outside 1-10", () => {
    const out = cleanRatings("Ali", { Ali: 10, Veli: 7, Can: 0, Mert: 11, Okan: 1, Emre: 10 });
    expect(out).toEqual({ Veli: 7, Okan: 1, Emre: 10 });
  });

  it("names the highest average as man of the match", () => {
    const motm = manOfTheMatch([
      { player_name: "Ali", avg_score: 7.5, votes: 8 },
      { player_name: "Veli", avg_score: 8.25, votes: 4 },
      { player_name: "Can", avg_score: 6, votes: 9 },
    ]);
    expect(motm?.player_name).toBe("Veli");
  });
});

describe("top scorers", () => {
  it("adds goals across matches and ranks most goals first", () => {
    const rows = topScorers([
      { match_id: "m1", player_name: "Okan", goals: 3 },
      { match_id: "m2", player_name: "okan", goals: 2 },
      { match_id: "m1", player_name: "Barış", goals: 4 },
    ]);
    expect(rows.map((r) => [r.player_name, r.goals, r.matches])).toEqual([
      ["Okan", 5, 2],
      ["Barış", 4, 1],
    ]);
  });
});

describe("fair team split", () => {
  const players: SplitPlayer[] = [
    { id: "g1", name: "G1", position: "GK", rating: 7 },
    { id: "g2", name: "G2", position: "GK", rating: 6 },
    { id: "d1", name: "D1", position: "DEF", rating: 8 },
    { id: "d2", name: "D2", position: "DEF", rating: 5 },
    { id: "m1", name: "M1", position: "MID", rating: 9 },
    { id: "m2", name: "M2", position: "MID", rating: 6 },
    { id: "m3", name: "M3", position: "MID", rating: 7 },
    { id: "m4", name: "M4", position: "MID", rating: 5 },
    { id: "f1", name: "F1", position: "FWD", rating: 9 },
    { id: "f2", name: "F2", position: "FWD", rating: 4 },
  ];

  it("gives each team one goalkeeper and the same number of players", () => {
    const split = fairSplit(players);
    const blue = players.filter((p) => split[p.id] === "blue");
    const red = players.filter((p) => split[p.id] === "red");
    expect(blue.length).toBe(5);
    expect(red.length).toBe(5);
    expect(blue.filter((p) => p.position === "GK").length).toBe(1);
    expect(red.filter((p) => p.position === "MID").length).toBe(2);
  });

  it("keeps the total rating gap within 2 points", () => {
    const split = fairSplit(players);
    const total = (t: string) => players.filter((p) => split[p.id] === t).reduce((s, p) => s + p.rating, 0);
    expect(Math.abs(total("blue") - total("red"))).toBeLessThanOrEqual(2);
  });

  it("never lets team sizes differ by more than one with an odd squad", () => {
    const split = fairSplit(players.slice(0, 7));
    const blue = Object.values(split).filter((t) => t === "blue").length;
    expect(Math.abs(blue - (7 - blue))).toBeLessThanOrEqual(1);
  });
});

describe("goalsAllowed", () => {
  it("blocks goals before kickoff and allows them from kickoff on", () => {
    // 17 Nov 2026 21:00 in Türkiye = 18:00 UTC
    expect(goalsAllowed("2026-11-17", "21:00:00", Date.parse("2026-11-17T17:59:00Z"))).toBe(false);
    expect(goalsAllowed("2026-11-17", "21:00:00", Date.parse("2026-11-17T18:00:00Z"))).toBe(true);
  });
});
