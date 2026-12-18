import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface WrappedStats {
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  firstMatchDate: string | null;
  topMate: { name: string; count: number } | null;
  bestMatch: { title: string; date: string; goals: number } | null;
}

const EMPTY: WrappedStats = { matches: 0, wins: 0, draws: 0, losses: 0, firstMatchDate: null, topMate: null, bestMatch: null };

/** Private aggregates for the device that created this player's match signup. */
export const getWrappedStats = createServerFn({ method: "GET" })
  .inputValidator((input: { playerId: string; token: string }) => z.object({ playerId: z.string().uuid(), token: z.string().min(16).max(128) }).parse(input))
  .handler(async ({ data }): Promise<WrappedStats> => {
    const { assertPlayerOwnership } = await import("./player-ownership.server");
    await assertPlayerOwnership(data.playerId, data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10); // Türkiye = UTC+3

    const mine = await supabaseAdmin.from("signups").select("match_id, team, is_substitute").eq("player_id", data.playerId).limit(500);
    if (mine.error) throw new Error("Wrapped verisi yüklenemedi.");
    const ids = [...new Set((mine.data ?? []).map((s) => s.match_id))];
    if (ids.length === 0) return EMPTY;

    const [matchRes, goalRes] = await Promise.all([
      supabaseAdmin.from("matches").select("id, title, match_date, blue_score, red_score").in("id", ids),
      supabaseAdmin.from("goals").select("match_id, goals").eq("player_id", data.playerId).limit(500),
    ]);
    if (matchRes.error || goalRes.error) throw new Error("Wrapped verisi yüklenemedi.");

    // Only matches that have already been played count.
    const played = new Map((matchRes.data ?? []).filter((m) => m.match_date <= today).map((m) => [m.id, m]));
    if (played.size === 0) return EMPTY;

    let wins = 0, draws = 0, losses = 0;
    const myTeam = new Map<string, string>();
    for (const s of mine.data ?? []) {
      const m = played.get(s.match_id);
      if (!m || s.is_substitute || !s.team) continue;
      myTeam.set(s.match_id, s.team);
      if (m.blue_score == null || m.red_score == null) continue;
      const own = s.team === "blue" ? m.blue_score : m.red_score;
      const other = s.team === "blue" ? m.red_score : m.blue_score;
      if (own > other) wins++; else if (own === other) draws++; else losses++;
    }

    // Most frequent teammate: same match, same team, not a substitute.
    let topMate: WrappedStats["topMate"] = null;
    const teamMatchIds = [...myTeam.keys()];
    if (teamMatchIds.length > 0) {
      const mates = await supabaseAdmin.from("signups").select("match_id, team, player_id, player_name, is_substitute").in("match_id", teamMatchIds).limit(5000);
      if (mates.error) throw new Error("Wrapped verisi yüklenemedi.");
      const counts = new Map<string, { name: string; count: number }>();
      for (const row of mates.data ?? []) {
        if (row.is_substitute || row.player_id === data.playerId || row.team !== myTeam.get(row.match_id)) continue;
        const key = row.player_id ?? row.player_name.trim().toLocaleLowerCase("tr-TR");
        const cur = counts.get(key) ?? { name: row.player_name, count: 0 };
        cur.count++;
        counts.set(key, cur);
      }
      topMate = [...counts.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "tr"))[0] ?? null;
    }

    // Best single match by goals.
    const perMatch = new Map<string, number>();
    for (const g of goalRes.data ?? []) if (g.match_id) perMatch.set(g.match_id, (perMatch.get(g.match_id) ?? 0) + g.goals);
    let bestMatch: WrappedStats["bestMatch"] = null;
    for (const [id, goals] of perMatch) {
      const m = played.get(id);
      if (m && goals > 0 && (!bestMatch || goals > bestMatch.goals)) bestMatch = { title: m.title, date: m.match_date, goals };
    }

    const firstMatchDate = [...played.values()].map((m) => m.match_date).sort()[0] ?? null;
    return { matches: played.size, wins, draws, losses, firstMatchDate, topMate, bestMatch };
  });
