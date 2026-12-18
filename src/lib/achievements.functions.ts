import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Match participation is available only to the device that owns the player signup. */
export const getAchievementParticipation = createServerFn({ method: "GET" })
  .inputValidator((input: { playerId: string; token: string }) => z.object({ playerId: z.string().uuid(), token: z.string().min(16).max(128) }).parse(input))
  .handler(async ({ data }) => {
    const { assertPlayerOwnership } = await import("./player-ownership.server");
    await assertPlayerOwnership(data.playerId, data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const matches = new Set<string>();
    let cursor: string | undefined;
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
