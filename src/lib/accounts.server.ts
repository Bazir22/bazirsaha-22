import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Server-only helpers for player accounts. An account is a Supabase Auth user that is linked to
// exactly one player through app_metadata.player_id (only the server can set it, users cannot edit it).
// The password a person types is never sent to Supabase Auth as is: it is turned into a long
// derived secret first, so even very short passwords like 123456 work and no "weak password" rule can reject them.

const enc = new TextEncoder();
const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

export const accountEmail = (playerId: string) => `${playerId}@players.bazirsaha.invalid`;

export async function sha256Hex(value: string) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(value)));
}

export async function authPassword(playerId: string, password: string) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("Sunucu ayarı eksik.");
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(`bazirsaha-account:${playerId}:${password}`)));
}

export async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Throwaway anonymous client, used only to run the password sign-in on the server. */
export function publicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export async function listAccountUsers() {
  const sb = await adminClient();
  const { data, error } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error("Hesaplar yüklenemedi.");
  return data.users.flatMap((user) => {
    const playerId = user.app_metadata?.["player_id"];
    return typeof playerId === "string" ? [{ userId: user.id, playerId, bannedUntil: user.banned_until ?? null, pending: user.app_metadata?.["pending"] === true }] : [];
  });
}

/** The player behind a browser session, or null for guests / invalid / banned sessions. */
export async function playerFromAccessToken(accessToken: string): Promise<{ id: string; name: string } | null> {
  const sb = await adminClient();
  const { data, error } = await sb.auth.getUser(accessToken);
  if (error || !data.user) return null;
  const playerId = data.user.app_metadata?.["player_id"];
  if (typeof playerId !== "string") return null;
  if (data.user.app_metadata?.["pending"] === true) return null; // waiting for admin approval
  if (data.user.banned_until && new Date(data.user.banned_until).getTime() > Date.now()) return null;
  const player = await sb.from("players").select("id, name").eq("id", playerId).maybeSingle();
  if (player.error || !player.data) return null;
  return { id: player.data.id, name: player.data.name };
}
