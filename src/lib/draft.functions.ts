import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { DraftState, Preference } from "./draft";

function publicClient() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Bağlantı kurulamadı");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}
const id = z.string().uuid();
const token = z.string().min(16).max(128);
export const getDraft = createServerFn({ method: "GET" })
  .inputValidator((input: { matchId: string }) => z.object({ matchId: id }).parse(input))
  .handler(async ({ data }): Promise<DraftState | null> => {
    const sb = publicClient();
    const { data: row, error } = await sb.from("match_drafts").select("state").eq("match_id", data.matchId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    const state = row.state as unknown as DraftState;
    const roster = await sb.rpc("match_player_signups", { p_match_id: data.matchId });
    if (roster.error) throw new Error(roster.error.message);
    const identities = new Map((roster.data ?? []).map(p => [p.id, p.player_id]));
    const { withPlayerAvatars } = await import("./player-photos.server");
    return { ...state, players: await withPlayerAvatars(sb, state.players.map(p => ({ ...p, player_id: identities.get(p.id) ?? null }))) };
  });
export const draftIdentity = createServerFn({ method: "POST" })
  .inputValidator((input: { matchId: string; token: string }) => z.object({ matchId: id, token }).parse(input))
  .handler(async ({ data }) => {
    const { data: team, error } = await publicClient().rpc("draft_identity", { p_match_id: data.matchId, p_token: data.token });
    if (error) throw new Error(error.message);
    return team === "blue" || team === "red" ? team : null;
  });
export const advanceDraft = createServerFn({ method: "POST" })
  .inputValidator((input: { matchId: string; token: string }) => z.object({ matchId: id, token }).parse(input))
  .handler(async ({ data }) => {
    const { error } = await publicClient().rpc("draft_advance", { p_match_id: data.matchId, p_token: data.token });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const preferDraft = createServerFn({ method: "POST" })
  .inputValidator((input: { matchId: string; playerId: string; preference: Preference; token: string }) => z.object({ matchId: id, playerId: id, preference: z.enum(["GK", "DEF", "MID", "FWD", "ANY"]), token }).parse(input))
  .handler(async ({ data }) => {
    const { error } = await publicClient().rpc("draft_prefer", { p_match_id: data.matchId, p_player: data.playerId, p_preference: data.preference, p_token: data.token });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const pickDraft = createServerFn({ method: "POST" })
  .inputValidator((input: { matchId: string; playerId: string; token: string; revision: number }) => z.object({ matchId: id, playerId: id, token, revision: z.number().int().nonnegative() }).parse(input))
  .handler(async ({ data }) => {
    const { error } = await publicClient().rpc("draft_pick", { p_match_id: data.matchId, p_player: data.playerId, p_token: data.token, p_revision: data.revision });
    if (error) throw new Error(error.message);
    return { ok: true };
  });