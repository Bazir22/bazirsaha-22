import { supabaseAdmin } from "@/integrations/supabase/client.server";

async function tokenHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Persistent player/device grant; a same-name signup never grants historical access. */
export async function assertPlayerOwnership(playerId: string, token: string) {
  const proof = await supabaseAdmin.from("player_devices").select("player_id")
    .eq("player_id", playerId).eq("token_hash", await tokenHash(token)).limit(1).maybeSingle();
  if (proof.error) throw new Error("Oyuncu sahipliği doğrulanamadı.");
  if (!proof.data) throw new Error("Bu oyuncunun bilgileri yalnızca doğrulanmış cihazında görüntülenebilir.");
}
