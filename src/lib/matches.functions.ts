import { createServerFn } from "@tanstack/react-start";
import { notFound } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import type { Match, Signup } from "@/lib/lineup";
import type { GoalRow, RatingRow } from "@/lib/stats";

function makePublicClient() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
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

export type MediaKind = "youtube" | "instagram" | "video" | "link" | "photo";
export interface MediaItem {
  id: string;
  match_id: string | null;
  title: string;
  url: string | null;
  kind: MediaKind;
  added_by: string | null;
  created_at: string;
  match_title: string | null;
}

type MediaRow = Database["public"]["Tables"]["media"]["Row"] & { matches?: { title: string } | null };

async function signPrivatePaths(paths: string[]) {
  const signed = new Map<string, string>();
  if (paths.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.storage.from("media").createSignedUrls(paths, 60 * 60 * 24);
    const serverBase = process.env["SUPABASE_URL"] ?? "";
    const browserBase = (import.meta.env["VITE_SUPABASE_URL"] as string | undefined) ?? serverBase;
    for (const d of data ?? []) {
      if (d.path && d.signedUrl) signed.set(d.path, d.signedUrl.replace(serverBase, browserBase));
    }
  }
  return signed;
}

/** Uploaded clips live in a private bucket; hand out long-lived signed links for viewing. */
async function withPlayableUrls(rows: MediaRow[]): Promise<MediaItem[]> {
  const paths = rows.map((r) => r.storage_path).filter((p): p is string => !!p);
  const signed = await signPrivatePaths(paths);
  return rows.map((r) => ({
    id: r.id,
    match_id: r.match_id,
    title: r.title,
    url: r.storage_path ? (signed.get(r.storage_path) ?? null) : r.url,
    kind: r.kind as MediaKind,
    added_by: r.added_by,
    created_at: r.created_at,
    match_title: r.matches?.title ?? null,
  }));
}

type SignupWithPath = Signup & { avatar_path: string | null };
async function withAvatarUrls(rows: SignupWithPath[]): Promise<Signup[]> {
  const paths = rows.map((r) => r.avatar_path).filter((p): p is string => !!p);
  const signed = await signPrivatePaths(paths);
  return rows.map((r) => ({
    id: r.id,
    match_id: r.match_id,
    player_name: r.player_name,
    team: r.team,
    position: r.position,
    slot: r.slot,
    is_substitute: r.is_substitute,
    created_at: r.created_at,
    avatar_url: r.avatar_path ? (signed.get(r.avatar_path) ?? null) : null,
  }));
}

export type MatchSummary = Match & { main_count: number; bench_count: number };

export const listMatches = createServerFn({ method: "GET" }).handler(async () => {
  const sb = makePublicClient();
  const [{ data, error }, counts] = await Promise.all([
    sb
      .from("matches")
      .select("*")
      .order("match_date", { ascending: false })
      .order("match_time", { ascending: false })
      .limit(60),
    sb.rpc("match_signup_counts"),
  ]);
  if (error) throw new Error(error.message);
  if (counts.error) throw new Error(counts.error.message);
  const byMatch = new Map((counts.data ?? []).map((c) => [c.match_id, c]));
  return (data ?? []).map((m) => ({
    ...(m as Match),
    main_count: byMatch.get(m.id)?.main_count ?? 0,
    bench_count: byMatch.get(m.id)?.bench_count ?? 0,
  })) as MatchSummary[];
});

export const getMatch = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const sb = makePublicClient();
    const [m, s, g, r, v, md] = await Promise.all([
      sb.from("matches").select("*").eq("id", data.id).maybeSingle(),
      sb.rpc("match_signups", { p_match_id: data.id }),
      sb.from("goals").select("match_id, player_name, goals").eq("match_id", data.id).order("goals", { ascending: false }),
      sb.rpc("match_rating_summary", { p_match_id: data.id }),
      sb.rpc("match_rating_voters", { p_match_id: data.id }),
      sb.from("media").select("*").eq("match_id", data.id).order("created_at", { ascending: false }).limit(20),
    ]);
    for (const res of [m, s, g, r, v, md]) if (res.error) throw new Error(res.error.message);
    if (!m.data) throw notFound();
    return {
      match: m.data as Match,
      signups: await withAvatarUrls((s.data ?? []) as SignupWithPath[]),
      goals: (g.data ?? []) as GoalRow[],
      ratings: ((r.data ?? []) as RatingRow[]).map((x) => ({ ...x, avg_score: Number(x.avg_score) })),
      voters: ((v.data ?? []) as { rater_name: string }[]).map((x) => x.rater_name),
      media: await withPlayableUrls((md.data ?? []) as MediaRow[]),
    };
  });

export const listPlayers = createServerFn({ method: "GET" }).handler(async () => {
  const sb = makePublicClient();
  const { data, error } = await sb.from("players").select("name, position").order("name").limit(500);
  if (error) throw new Error(error.message);
  return data ?? [];
});

export interface LeaderRow {
  player_name: string;
  avg_score: number;
  votes: number;
  matches: number;
  motm: number;
}

export const getLeaderboards = createServerFn({ method: "GET" }).handler(async () => {
  const sb = makePublicClient();
  const [g, m, r] = await Promise.all([
    sb.from("goals").select("match_id, player_name, goals").limit(5000),
    sb.from("manual_goals").select("player_name, goals").limit(1000),
    sb.rpc("rating_leaderboard"),
  ]);
  if (g.error) throw new Error(g.error.message);
  if (m.error) throw new Error(m.error.message);
  if (r.error) throw new Error(r.error.message);
  const goals: GoalRow[] = [
    ...((g.data ?? []) as GoalRow[]),
    ...(m.data ?? []).map((x) => ({ match_id: null, player_name: x.player_name, goals: x.goals })),
  ];
  return {
    goals,
    ratings: ((r.data ?? []) as LeaderRow[]).map((x) => ({ ...x, avg_score: Number(x.avg_score) })),
  };
});

export const listMedia = createServerFn({ method: "GET" }).handler(async () => {
  const sb = makePublicClient();
  const { data, error } = await sb
    .from("media")
    .select("*, matches(title)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return withPlayableUrls((data ?? []) as MediaRow[]);
});
