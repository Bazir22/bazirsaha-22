import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Public achievement aggregate only; never return signup rows or private fields. */
export const getAchievementParticipation = createServerFn({ method: "GET" })
  .inputValidator((input: { playerId: string }) => z.object({ playerId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const matches = new Set<string>();
    let cursor: string | undefined;
    // Indexed, one-player projection. Stop at the highest badge threshold.
    while (matches.size < 25) {
      let query = supabaseAdmin.from("signups").select("match_id")
        .eq("player_id", data.playerId).order("match_id").limit(100);
      if (cursor) query = query.gt("match_id", cursor);
      const result = await query;
      if (result.error) throw new Error("Maç katılımı yüklenemedi.");
      const rows = result.data ?? [];
      if (rows.length === 0) break;
      for (const row of rows) matches.add(row.match_id);
      cursor = rows[rows.length - 1]?.match_id;
    }
    return { participations: Math.min(25, matches.size) };
  });