import { describe, expect, it } from "vitest";
import { isPlayerPhoto, PLAYER_PHOTO_SIZE, squareCrop } from "./player-photo";
import { topScorers } from "./stats";

describe("permanent player photos", () => {
  it("centers a landscape square before resizing to 400×400", () => {
    expect(squareCrop(1200, 800)).toEqual({ x: 200, y: 0, side: 800 });
    expect(PLAYER_PHOTO_SIZE).toBe(400);
  });
  it("centers a portrait square", () => {
    expect(squareCrop(800, 1200)).toEqual({ x: 0, y: 200, side: 800 });
  });
  it("only accepts JPEG data with 400×400 dimensions", () => {
    const photo = new Uint8Array([255,216,255,192,0,8,8,1,144,1,144,0]);
    expect(isPlayerPhoto(photo)).toBe(true);
    photo[10] = 145;
    expect(isPlayerPhoto(photo)).toBe(false);
    expect(isPlayerPhoto(new Uint8Array([1,2,3]))).toBe(false);
  });
  it("keeps a player's photo across different matches and names by ID", () => {
    const rows = topScorers([
      { player_id: "one", player_name: "Ali", avatar_url: "signed-photo", match_id: "match1", goals: 2 },
      { player_id: "one", player_name: "Ali Veli", avatar_url: "signed-photo", match_id: "match2", goals: 3 },
      { player_id: "two", player_name: "Ali", avatar_url: null, match_id: "match2", goals: 1 },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ player_id: "one", avatar_url: "signed-photo", goals: 5, matches: 2 });
    expect(rows[1]).toMatchObject({ player_id: "two", avatar_url: null, goals: 1 });
  });
});