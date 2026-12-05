import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Only sign paths obtained from publicly readable player records, never caller-supplied paths. */
export async function withPlayerAvatars<T extends { player_id?: string | null }>(sb: SupabaseClient<Database>, rows: T[]): Promise<(T & { avatar_url: string | null })[]> {
  const ids = [...new Set(rows.flatMap(row => row.player_id ? [row.player_id] : []))];
  if (!ids.length) return rows.map(row => ({ ...row, avatar_url: null }));
  const { data, error } = await sb.from("players").select("id, photo_url").in("id", ids);
  if (error) throw new Error(error.message);
  const paths = [...new Set((data ?? []).flatMap(p => p.photo_url && /^(avatars|player-photos)\/[0-9a-f-]{36}-[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/.test(p.photo_url) ? [p.photo_url] : []))];
  const urls = new Map<string, string>();
  if (paths.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.storage.from("media").createSignedUrls(paths, 86400);
    if (result.error) throw new Error(result.error.message);
    const serverBase = process.env["SUPABASE_URL"] ?? "";
    const browserBase = import.meta.env["VITE_SUPABASE_URL"] ?? serverBase;
    for (const item of result.data ?? []) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl.replace(serverBase, browserBase));
  }
  const photos = new Map((data ?? []).map(p => [p.id, p.photo_url ? urls.get(p.photo_url) ?? null : null]));
  return rows.map(row => ({ ...row, avatar_url: row.player_id ? photos.get(row.player_id) ?? null : null }));
}