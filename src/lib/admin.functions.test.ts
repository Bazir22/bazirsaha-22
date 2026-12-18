import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const state = vi.hoisted(() => ({ tables: {} as Record<string, Row[]>, touched: [] as string[] }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (input: unknown) => unknown = (input) => input;
    const builder = {
      inputValidator(fn: (input: unknown) => unknown) { validate = fn; return builder; },
      handler(fn: (input: { data: unknown }) => unknown) { return async ({ data }: { data: unknown }) => fn({ data: validate(data) }); },
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    storage: { from: () => ({
      download: async () => ({ data: { arrayBuffer: async () => new Uint8Array([255,216,255,192,0,8,8,1,144,1,144,0]).buffer }, error: null }),
      createSignedUploadUrl: async (path: string) => ({ data: { path, token: "test-upload-token" }, error: null }),
      remove: async () => ({ error: null }),
    }) },
    rpc: async (_name: string, args: { p_signup_id: string }) => {
      state.tables["signups"] = state.tables["signups"]?.filter(row => row["id"] !== args.p_signup_id) ?? [];
      return { error: null };
    },
    from(table: string) {
      state.touched.push(table);
      let operation = "select";
      let payload: Row = {};
      const filters: ((row: Row) => boolean)[] = [];
      let single = false;
      const query = {
        select() { return query; },
        order() { return query; },
        eq(key: string, value: unknown) { filters.push((row) => row[key] === value); return query; },
        in(key: string, values: unknown[]) { filters.push((row) => values.includes(row[key])); return query; },
        maybeSingle() { single = true; return query; },
        insert(value: Row) { operation = "insert"; payload = value; return query; },
        update(value: Row) { operation = "update"; payload = value; return query; },
        delete() { operation = "delete"; return query; },
        then(resolve: (result: { data: Row | Row[] | null; error: null }) => unknown) {
          const rows = state.tables[table] ?? [];
          const selected = rows.filter((row) => filters.every((filter) => filter(row)));
          if (operation === "insert") rows.push({ id: crypto.randomUUID(), ...payload });
          if (operation === "update") for (const row of selected) Object.assign(row, payload);
          state.tables[table] = operation === "delete" ? rows.filter((row) => !selected.includes(row)) : rows;
          return Promise.resolve(resolve({ data: single ? selected[0] ?? null : selected, error: null }));
        },
      };
      return query;
    },
  },
}));

import { adminPreparePlayerPhoto, adminRemoveSignup, adminBenchAll, adminPlaceSignup, adminDeleteRating, adminListRatings, adminRemoveScorer, adminResetRater, adminSetScorerGoals, adminUpdateRating, adminUpdateSignup } from "./admin.functions";
import { topScorers } from "./stats";

const pin = "unit-test-pin";
const matchId = "f0000000-0000-4000-8000-000000000001";
const otherMatch = "f0000000-0000-4000-8000-000000000002";
const voteId = "f1000000-0000-4000-8000-000000000001";
const playerId = "f3000000-0000-4000-8000-000000000001";
beforeEach(() => {
  vi.stubEnv("ADMIN_PIN", pin);
  state.touched = [];
  state.tables = {
    players: [{ id: playerId, name: "Ali", photo_url: null }],
    signups: [{ id: voteId, match_id: matchId, player_id: playerId, player_name: "Ali", avatar_path: null }],
    goals: [{ id: "g1", match_id: matchId, player_name: "Ali", goals: 2 }],
    manual_goals: [{ id: "g2", player_name: "Ali", goals: 1 }],
    ratings: [
      { id: voteId, match_id: matchId, rater_name: "Ali", ratee_name: "Veli", score: 7, rater_token: "device-one" },
      { id: "vote2", match_id: matchId, rater_name: "Ali", ratee_name: "Can", score: 8, rater_token: "device-one" },
      { id: "vote3", match_id: matchId, rater_name: "Veli", ratee_name: "Ali", score: 9, rater_token: "device-two" },
      { id: "vote4", match_id: otherMatch, rater_name: "Ali", ratee_name: "Can", score: 6, rater_token: "device-one" },
    ],
  };
});

describe("PIN-protected scorer and rating actions", () => {
  it("rejects manual roster moves and bench-all before accessing data with a wrong PIN", async () => {
    await expect(adminPlaceSignup({ data: { pin: "wrong", matchId, signupId: voteId, target: { team: "red", slot: 1 }, expected: { team: "blue", slot: 1, bench: false, occupant: null } } })).rejects.toThrow("Hatalı");
    await expect(adminBenchAll({ data: { pin: "wrong", matchId } })).rejects.toThrow("Hatalı");
    expect(state.touched).toEqual([]);
  });
  it("rejects every added admin action before accessing private data with a wrong PIN", async () => {
    await expect(adminListRatings({ data: { pin: "wrong", matchId } })).rejects.toThrow("Hatalı");
    await expect(adminUpdateRating({ data: { pin: "wrong", id: voteId, score: 8 } })).rejects.toThrow("Hatalı");
    await expect(adminDeleteRating({ data: { pin: "wrong", id: voteId } })).rejects.toThrow("Hatalı");
    await expect(adminResetRater({ data: { pin: "wrong", matchId, rater: "Ali" } })).rejects.toThrow("Hatalı");
    await expect(adminSetScorerGoals({ data: { pin: "wrong", name: "Ali", total: 3 } })).rejects.toThrow("Hatalı");
    await expect(adminRemoveScorer({ data: { pin: "wrong", name: "Ali" } })).rejects.toThrow("Hatalı");
    expect(state.touched).toEqual([]);
  });
  it("rejects signup name and photo changes with a wrong PIN", async () => {
    await expect(adminUpdateSignup({ data: { pin: "wrong", signupId: voteId, name: "Berat" } })).rejects.toThrow("Hatalı");
    expect(state.touched).toEqual([]);
  });
  it("stores the photo on the player record, not the match or device", async () => {
    const avatarPath = `player-photos/${playerId}-f2000000-0000-4000-8000-000000000001.jpg`;
    await adminUpdateSignup({ data: { pin, signupId: voteId, name: "Berat Azır", avatarPath } });
    expect(state.tables["signups"]?.[0]?.["player_name"]).toBe("Berat Azır");
    expect(state.tables["signups"]?.[0]?.["avatar_path"]).toBeNull();
    expect(state.tables["players"]?.[0]?.["photo_url"]).toBe(avatarPath);
  });
  it("only the admin can request a photo upload", async () => {
    await expect(adminPreparePlayerPhoto({ data: { pin: "wrong", signupId: voteId } })).rejects.toThrow("Hatalı");
    expect(state.touched).toEqual([]);
    const upload = await adminPreparePlayerPhoto({ data: { pin, signupId: voteId } });
    expect(upload.path.startsWith(`player-photos/${playerId}-`)).toBe(true);
  });
  it("rejects a photo belonging to a different player ID", async () => {
    await expect(adminUpdateSignup({ data: { pin, signupId: voteId, name: "Ali", avatarPath: `player-photos/${voteId}-f2000000-0000-4000-8000-000000000001.jpg` } })).rejects.toThrow("bu oyuncuya ait değil");
    expect(state.tables["players"]?.[0]?.["photo_url"]).toBeNull();
  });
  it("removing a match signup keeps the player's permanent photo", async () => {
    const player = state.tables["players"]?.[0];
    if (!player) throw new Error("Missing player fixture");
    player["photo_url"] = "player-photos/permanent.jpg";
    await adminRemoveSignup({ data: { pin, signupId: voteId } });
    expect(state.tables["signups"]).toEqual([]);
    expect(player["photo_url"]).toBe("player-photos/permanent.jpg");
  });
  it("lists votes only for the selected match", async () => {
    const rows = await adminListRatings({ data: { pin, matchId } });
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.id)).not.toContain("vote4");
  });
  it("edits one rating to 10 without changing another vote", async () => {
    await adminUpdateRating({ data: { pin, id: voteId, score: 10 } });
    expect(state.tables["ratings"]?.find((row) => row["id"] === voteId)?.["score"]).toBe(10);
    expect(state.tables["ratings"]?.find((row) => row["id"] === "vote2")?.["score"]).toBe(8);
  });
  it("accepts a score of 1", async () => {
    await adminUpdateRating({ data: { pin, id: voteId, score: 1 } });
    expect(state.tables["ratings"]?.find((row) => row["id"] === voteId)?.["score"]).toBe(1);
  });
  it.each([0, 11, 1.5])("rejects an invalid score of %s", async (score) => {
    await expect(adminUpdateRating({ data: { pin, id: voteId, score } })).rejects.toThrow();
    expect(state.touched).toEqual([]);
  });
  it("deletes only the selected vote", async () => {
    await adminDeleteRating({ data: { pin, id: voteId } });
    expect(state.tables["ratings"]?.map((row) => row["id"])).toEqual(["vote2", "vote3", "vote4"]);
  });
  it("reset removes all ownership-bearing votes for a rater only in the selected match", async () => {
    const result = await adminResetRater({ data: { pin, matchId, rater: "ALİ" } });
    expect(result.removed).toBe(2);
    expect(state.tables["ratings"]?.map((row) => row["id"])).toEqual(["vote3", "vote4"]);
  });
  it("sets total goals to 5 while preserving the 2 match goals", async () => {
    await adminSetScorerGoals({ data: { pin, name: "Ali", total: 5 } });
    expect(state.tables["manual_goals"]?.[0]?.["goals"]).toBe(3);
    expect(state.tables["goals"]?.[0]?.["goals"]).toBe(2);
    expect(topScorers([{ match_id: matchId, player_name: "Ali", goals: 2 }, { match_id: null, player_name: "Ali", goals: 3 }])[0]).toEqual({ player_name: "Ali", goals: 5, matches: 1 });
  });
  it("adds a new manual scorer", async () => {
    await adminSetScorerGoals({ data: { pin, name: "Can", total: 4 } });
    expect(state.tables["manual_goals"]?.find((row) => row["player_name"] === "Can")?.["goals"]).toBe(4);
  });
  it("removes match and manual goals only for the selected scorer", async () => {
    state.tables["goals"]?.push({ id: "g3", player_name: "Veli", goals: 4 });
    await adminRemoveScorer({ data: { pin, name: "ALİ" } });
    expect(state.tables["goals"]?.map((row) => row["player_name"])).toEqual(["Veli"]);
    expect(state.tables["manual_goals"]).toEqual([]);
  });
});
