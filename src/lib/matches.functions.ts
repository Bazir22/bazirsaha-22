import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Match, Signup } from "@/lib/lineup";

function makePublicClient(url: string, key: string) {
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export type MatchSummary = Match & { main_count: number; bench_count: number };

export const listMatches = createServerFn({ method: "GET" }).handler(async () => {
  const sb = makePublicClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!);
  const { data, error } = await sb
    .from("matches")
    .select("*, signups(is_substitute)")
    .order("match_date", { ascending: false })
    .order("match_time", { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []).map(({ signups, ...m }) => ({
    ...(m as Match),
    main_count: (signups ?? []).filter((s) => !s.is_substitute).length,
    bench_count: (signups ?? []).filter((s) => s.is_substitute).length,
  })) as MatchSummary[];
});

export const getMatch = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const sb = makePublicClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!);
    const [{ data: match, error }, { data: signups, error: e2 }] = await Promise.all([
      sb.from("matches").select("*").eq("id", data.id).maybeSingle(),
      sb.from("signups").select("*").eq("match_id", data.id).order("created_at"),
    ]);
    if (error) throw new Error(error.message);
    if (e2) throw new Error(e2.message);
    if (!match) throw notFound();
    return { match: match as Match, signups: (signups ?? []) as Signup[] };
  });

export const listPlayers = createServerFn({ method: "GET" }).handler(async () => {
  const sb = makePublicClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!);
  const { data, error } = await sb.from("players").select("name").order("name").limit(500);
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => p.name);
});
