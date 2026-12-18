import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => {
  const filters: Record<string, string> = {};
  const maybeSingle = vi.fn();
  const query = {
    select() { return query; },
    eq(key: string, value: string) { filters[key] = value; return query; },
    limit() { return query; },
    maybeSingle,
  };
  return { filters, maybeSingle, from: vi.fn(() => query) };
});
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mock.from } }));

import { assertPlayerOwnership } from "./player-ownership.server";

const playerId = "f3000000-0000-4000-8000-000000000001";
beforeEach(() => {
  for (const key of Object.keys(mock.filters)) delete mock.filters[key];
  mock.maybeSingle.mockReset();
});

describe("persistent player/device ownership", () => {
  it("accepts only a persisted grant for the requested player", async () => {
    mock.maybeSingle.mockResolvedValue({ data: { player_id: playerId }, error: null });
    await expect(assertPlayerOwnership(playerId, "a-very-long-device-token")).resolves.toBeUndefined();
    expect(mock.filters["player_id"]).toBe(playerId);
    expect(mock.filters["token_hash"]).toMatch(/^[0-9a-f]{64}$/);
    expect(mock.from).toHaveBeenCalledWith("player_devices");
  });

  it("rejects a device without a persisted grant", async () => {
    mock.maybeSingle.mockResolvedValue({ data: null, error: null });
    await expect(assertPlayerOwnership(playerId, "another-long-device-token")).rejects.toThrow("doğrulanmış cihazında");
  });
});
