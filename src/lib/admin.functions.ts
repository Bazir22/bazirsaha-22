import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { TablesUpdate } from "@/integrations/supabase/types";
import type { Position } from "@/lib/lineup";
import { goalsAllowed } from "@/lib/stats";
import type { RosterExpected, RosterTarget } from "@/lib/manual-roster";
import { draftSlots, type Preference } from "@/lib/draft";
import { isPlayerPhoto } from "@/lib/player-photo";

// Admin actions are guarded by a shared PIN kept in the ADMIN_PIN secret.
// Every call re-checks it on the server; the browser only remembers what the admin typed.

function pinMatches(given: string, expected: string | undefined) {
  if (!expected) throw new Error("Yönetici şifresi henüz ayarlanmadı.");
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

function assertPin(given: string, expected: string | undefined) {
  if (!pinMatches(given, expected)) throw new Error("Hatalı yönetici şifresi.");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const pin = z.string().min(1).max(100);
const uuid = z.string().uuid();
const matchFields = z.object({
  title: z.string().trim().min(1).max(60),
  field_name: z.string().trim().min(1).max(80),
  location: z.string().trim().max(120).nullable(),
  match_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  match_time: z.string().regex(/^\d{2}:\d{2}$/),
  capacity: z.number().int().min(2).max(40).refine((n) => n % 2 === 0, "Kapasite çift sayı olmalı"),
  notes: z.string().trim().max(300).nullable(),
});
const score = z.number().int().min(0).max(99).nullable();
const position = z.enum(["GK", "DEF", "MID", "FWD"]).nullable();

export const verifyAdminPin = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string }) => z.object({ pin }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    return { ok: true };
  });

export const createMatch = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; match: z.infer<typeof matchFields> }) =>
    z.object({ pin, match: matchFields }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: row, error } = await sb.from("matches").insert({ ...data.match, is_open: true }).select("id").single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const updateMatch = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; id: string; patch: Partial<z.infer<typeof matchFields>> & { is_open?: boolean; blue_score?: number | null; red_score?: number | null } }) =>
    z
      .object({
        pin,
        id: uuid,
        patch: matchFields
          .partial()
          .extend({ is_open: z.boolean().optional(), blue_score: score.optional(), red_score: score.optional() }),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const patch = Object.fromEntries(
      Object.entries(data.patch).filter(([, v]) => v !== undefined),
    ) as TablesUpdate<"matches">;
    const { error } = await sb.from("matches").update(patch).eq("id", data.id);
    if (error) throw new Error(error.message);
    if (data.patch.capacity !== undefined) {
      const { error: e2 } = await sb.rpc("admin_rebalance", { p_match_id: data.id });
      if (e2) throw new Error(e2.message);
    }
    return { ok: true };
  });

export const deleteMatch = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; id: string }) => z.object({ pin, id: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.from("matches").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminAddPlayer = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; name: string; team: "blue" | "red"; position: Position | null }) =>
    z
      .object({ pin, matchId: uuid, name: z.string().min(2).max(40), team: z.enum(["blue", "red"]), position })
      .parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_add_player", {
      p_match_id: data.matchId,
      p_name: data.name,
      p_team: data.team,
      p_position: data.position as string,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminRemoveSignup = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; signupId: string }) => z.object({ pin, signupId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_remove_signup", { p_signup_id: data.signupId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminPreparePlayerPhoto = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; signupId: string }) => z.object({ pin, signupId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: signup, error } = await sb.from("signups").select("player_id").eq("id", data.signupId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!signup?.player_id) throw new Error("Oyuncu kaydı bulunamadı");
    const path = `player-photos/${signup.player_id}-${crypto.randomUUID()}.jpg`;
    const result = await sb.storage.from("media").createSignedUploadUrl(path);
    if (result.error) throw new Error(result.error.message);
    return { path, token: result.data.token };
  });

export const adminUpdateSignup = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; signupId: string; name: string; avatarPath?: string | null }) =>
    z.object({
      pin,
      signupId: uuid,
      name: z.string().trim().min(2).max(40),
      avatarPath: z.string().regex(/^player-photos\/[0-9a-f-]{36}-[0-9a-f-]{36}\.jpg$/).nullable().optional(),
    }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const patch: TablesUpdate<"signups"> = { player_name: data.name };
    const { data: signup, error: readError } = await sb.from("signups").select("player_id").eq("id", data.signupId).maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!signup?.player_id) throw new Error("Oyuncu kaydı bulunamadı");
    let previousPath: string | null = null;
    if (data.avatarPath !== undefined) {
      if (data.avatarPath) {
        if (!data.avatarPath.startsWith(`player-photos/${signup.player_id}-`)) throw new Error("Fotoğraf bu oyuncuya ait değil");
        const downloaded = await sb.storage.from("media").download(data.avatarPath);
        if (downloaded.error) throw new Error(downloaded.error.message);
        if (!isPlayerPhoto(new Uint8Array(await downloaded.data.arrayBuffer()))) {
          await sb.storage.from("media").remove([data.avatarPath]);
          throw new Error("Fotoğraf 400×400 kare olmalı");
        }
      }
      const { data: current, error } = await sb.from("players").select("photo_url").eq("id", signup.player_id).maybeSingle();
      if (error) throw new Error(error.message);
      previousPath = current?.photo_url ?? null;
    }
    const { error } = await sb.from("signups").update(patch).eq("id", data.signupId);
    if (error) {
      if (data.avatarPath) await sb.storage.from("media").remove([data.avatarPath]);
      throw new Error(error.message);
    }
    if (data.avatarPath !== undefined) {
      const photo = await sb.from("players").update({ photo_url: data.avatarPath }).eq("id", signup.player_id);
      if (photo.error) {
        if (data.avatarPath) await sb.storage.from("media").remove([data.avatarPath]);
        throw new Error(photo.error.message);
      }
      if (previousPath && previousPath !== data.avatarPath && /^(avatars|player-photos)\//.test(previousPath)) await sb.storage.from("media").remove([previousPath]);
    }
    return { ok: true };
  });

export const adminMoveSignup = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; signupId: string; target: "blue" | "red" | "bench" }) =>
    z.object({ pin, signupId: uuid, target: z.enum(["blue", "red", "bench"]) }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_move_signup", { p_signup_id: data.signupId, p_target: data.target });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminPlaceSignup = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; signupId: string; target: RosterTarget; expected: RosterExpected }) =>
    z.object({
      pin, matchId: uuid, signupId: uuid,
      target: z.discriminatedUnion("team", [
        z.object({ team: z.literal("bench"), slot: z.null() }),
        z.object({ team: z.literal("blue"), slot: z.number().int().min(0).max(19) }),
        z.object({ team: z.literal("red"), slot: z.number().int().min(0).max(19) }),
      ]),
      expected: z.object({ team: z.enum(["blue", "red"]).nullable(), slot: z.number().int().nullable(), bench: z.boolean(), occupant: uuid.nullable() }),
    }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_place_signup", {
      p_match_id: data.matchId, p_signup_id: data.signupId, p_target: data.target.team,
      p_slot: data.target.slot as number, p_expected: data.expected,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminBenchAll = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string }) => z.object({ pin, matchId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_bench_all", { p_match_id: data.matchId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetPosition = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; signupId: string; position: Position | null }) =>
    z.object({ pin, signupId: uuid, position }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_set_position", {
      p_signup_id: data.signupId,
      p_position: data.position as string,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetTeams = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; assignments: { id: string; team: "blue" | "red" }[] }) =>
    z
      .object({
        pin,
        matchId: uuid,
        assignments: z.array(z.object({ id: uuid, team: z.enum(["blue", "red"]) })).max(40),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_set_teams", { p_match_id: data.matchId, p_assignments: data.assignments });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetGoals = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; name: string; goals: number }) =>
    z
      .object({ pin, matchId: uuid, name: z.string().trim().min(2).max(40), goals: z.number().int().min(0).max(50) })
      .parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: m, error: e0 } = await sb.from("matches").select("match_date, match_time").eq("id", data.matchId).maybeSingle();
    if (e0) throw new Error(e0.message);
    if (!m) throw new Error("Maç bulunamadı.");
    if (data.goals > 0 && !goalsAllowed(m.match_date, m.match_time, Date.now())) {
      throw new Error("Goller maç başladıktan sonra girilebilir.");
    }
    const { data: existing, error: e1 } = await sb
      .from("goals")
      .select("id, player_name")
      .eq("match_id", data.matchId);
    if (e1) throw new Error(e1.message);
    const row = (existing ?? []).find((r) => r.player_name.toLocaleLowerCase("tr-TR") === data.name.toLocaleLowerCase("tr-TR"));
    if (data.goals === 0) {
      if (row) {
        const { error } = await sb.from("goals").delete().eq("id", row.id);
        if (error) throw new Error(error.message);
      }
    } else if (row) {
      const { error } = await sb.from("goals").update({ goals: data.goals }).eq("id", row.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from("goals").insert({ match_id: data.matchId, player_name: data.name, goals: data.goals });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

/** Money is admin-only: never returned by any public function. */
export const adminGetFinance = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string }) => z.object({ pin, matchId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const [{ data: fin, error: e1 }, { data: signups, error: e2 }] = await Promise.all([
      sb.from("match_finance").select("fee_per_player").eq("match_id", data.matchId).maybeSingle(),
      sb.from("signups").select("id, signup_payments(paid)").eq("match_id", data.matchId),
    ]);
    if (e1) throw new Error(e1.message);
    if (e2) throw new Error(e2.message);
    const paid = (signups ?? [])
      .filter((s) => {
        const p = s.signup_payments as unknown as { paid: boolean } | { paid: boolean }[] | null;
        return Array.isArray(p) ? p.some((x) => x.paid) : !!p?.paid;
      })
      .map((s) => s.id);
    return { fee: fin?.fee_per_player ?? 0, paid };
  });

export const adminSetPaid = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; signupId: string; paid: boolean }) =>
    z.object({ pin, signupId: uuid, paid: z.boolean() }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb
      .from("signup_payments")
      .upsert({ signup_id: data.signupId, paid: data.paid, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetFee = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; fee: number }) =>
    z.object({ pin, matchId: uuid, fee: z.number().int().min(0).max(100000) }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.from("match_finance").upsert({ match_id: data.matchId, fee_per_player: data.fee });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteMedia = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; id: string }) => z.object({ pin, id: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: row, error: e1 } = await sb.from("media").select("storage_path").eq("id", data.id).maybeSingle();
    if (e1) throw new Error(e1.message);
    if (row?.storage_path) await sb.storage.from("media").remove([row.storage_path]);
    const { error } = await sb.from("media").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const scorerName = z.string().trim().min(2).max(40);

/**
 * Set a player's season total on the top-scorers board. Goals already recorded
 * on matches stay untouched; the difference goes into a manual entry.
 */
export const adminSetScorerGoals = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; name: string; total: number }) =>
    z.object({ pin, name: scorerName, total: z.number().int().min(0).max(500) }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const key = data.name.toLocaleLowerCase("tr-TR");
    const { data: rows, error: e1 } = await sb.from("goals").select("player_name, goals");
    if (e1) throw new Error(e1.message);
    const matchSum = (rows ?? [])
      .filter((r) => r.player_name.toLocaleLowerCase("tr-TR") === key)
      .reduce((s, r) => s + r.goals, 0);
    const manual = data.total - matchSum;
    if (manual < 0) {
      throw new Error(`Bu oyuncunun maçlarda işlenmiş ${matchSum} golü var; toplam bunun altına düşemez. Önce maç sayfasındaki golleri düzenle.`);
    }
    const { data: existing, error: e2 } = await sb.from("manual_goals").select("id, player_name");
    if (e2) throw new Error(e2.message);
    const row = (existing ?? []).find((r) => r.player_name.toLocaleLowerCase("tr-TR") === key);
    if (manual === 0) {
      if (row) {
        const { error } = await sb.from("manual_goals").delete().eq("id", row.id);
        if (error) throw new Error(error.message);
      }
    } else if (row) {
      const { error } = await sb.from("manual_goals").update({ goals: manual }).eq("id", row.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await sb.from("manual_goals").insert({ player_name: data.name, goals: manual });
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

/** Remove a player from the top-scorers board entirely (match goals + manual). */
export const adminRemoveScorer = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; name: string }) => z.object({ pin, name: scorerName }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const key = data.name.toLocaleLowerCase("tr-TR");
    const wipe = async (table: "goals" | "manual_goals") => {
      const { data: rows, error } = await sb.from(table).select("id, player_name");
      if (error) throw new Error(error.message);
      const ids = (rows ?? []).filter((r) => r.player_name.toLocaleLowerCase("tr-TR") === key).map((r) => r.id);
      if (ids.length) {
        const { error: e2 } = await sb.from(table).delete().in("id", ids);
        if (e2) throw new Error(e2.message);
      }
    };
    await wipe("goals");
    await wipe("manual_goals");
    return { ok: true };
  });

export interface AdminRatingRow {
  id: string;
  rater_name: string;
  ratee_name: string;
  score: number;
}

/** Admin-only: who gave whom what score in a match. */
export const adminListRatings = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string }) => z.object({ pin, matchId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: rows, error } = await sb
      .from("ratings")
      .select("id, rater_name, ratee_name, score")
      .eq("match_id", data.matchId)
      .order("rater_name")
      .order("ratee_name");
    if (error) throw new Error(error.message);
    return (rows ?? []) as AdminRatingRow[];
  });

export const adminUpdateRating = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; id: string; score: number }) =>
    z.object({ pin, id: uuid, score: z.number().int().min(1).max(10) }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.from("ratings").update({ score: data.score }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteRating = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; id: string }) => z.object({ pin, id: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.from("ratings").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Wipe every vote a rater cast in a match, so they can vote again from any device. */
export const adminResetRater = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; rater: string }) =>
    z.object({ pin, matchId: uuid, rater: scorerName }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const key = data.rater.toLocaleLowerCase("tr-TR");
    const { data: rows, error } = await sb.from("ratings").select("id, rater_name").eq("match_id", data.matchId);
    if (error) throw new Error(error.message);
    const ids = (rows ?? []).filter((r) => r.rater_name.toLocaleLowerCase("tr-TR") === key).map((r) => r.id);
    if (ids.length) {
      const { error: e2 } = await sb.from("ratings").delete().in("id", ids);
      if (e2) throw new Error(e2.message);
    }
    return { removed: ids.length };
  });

export const adminConfigureDraft = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; blue: string; red: string; counts: Record<Exclude<Preference, "ANY">, number>; seconds: number }) => z.object({
    pin, matchId: uuid, blue: uuid, red: uuid,
    counts: z.object({ GK: z.literal(1), DEF: z.number().int().min(0).max(8), MID: z.number().int().min(0).max(8), FWD: z.number().int().min(0).max(8) }),
    seconds: z.union([z.literal(120), z.literal(180)]),
  }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: keys, error } = await sb.rpc("admin_draft_configure", { p_match_id: data.matchId, p_blue: data.blue, p_red: data.red, p_slots: draftSlots(data.counts), p_seconds: data.seconds });
    if (error) throw new Error(error.message);
    return keys as { blue: string; red: string };
  });

export const adminAdvanceDraft = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string }) => z.object({ pin, matchId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_draft_advance", { p_match_id: data.matchId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDraftAction = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; matchId: string; action: "start" | "reset" | "cancel" | "links" }) => z.object({ pin, matchId: uuid, action: z.enum(["start", "reset", "cancel", "links"]) }).parse(i))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { data: keys, error } = await sb.rpc("admin_draft_action", { p_match_id: data.matchId, p_action: data.action });
    if (error) throw new Error(error.message);
    return keys as { blue?: string; red?: string };
  });

// Firebase connection credentials are injected by Lovable's connector; never put them in the browser.
export const adminSendAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((input: { pin: string; title: string; body: string }) => z.object({ pin, title: z.string().trim().min(1).max(80), body: z.string().trim().min(1).max(1000) }).parse(input))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.from("announcements").insert({ title: data.title, body: data.body });
    if (error) throw new Error(error.message);
    const apiKey = process.env["LOVABLE_API_KEY"];
    const connectionKey = process.env["FIREBASE_MESSAGING_API_KEY"];
    if (!apiKey || !connectionKey) return { sent: 0, failed: 0, configured: false, deliveryError: "" };
    let sent = 0, failed = 0, cursor = "", deliveryError = "";
    for (;;) {
      let query = sb.from("push_devices").select("id,token,platform").order("id").limit(100);
      if (cursor) query = query.gt("id", cursor);
      const page = await query;
      if (page.error) throw new Error(`Duyuru kaydedildi, cihaz listesi okunamadı: ${page.error.message}`);
      const rows = page.data ?? [];
      if (!rows.length) break;
      for (let i = 0; i < rows.length; i += 10) await Promise.all(rows.slice(i, i + 10).map(async device => {
        try {
          const response = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
            method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "X-Connection-Api-Key": connectionKey, "Content-Type": "application/json" },
            body: JSON.stringify({ message: {
              token: device.token,
              data: { title: data.title, body: data.body, path: "/" },
              ...(device.platform === "android" ? { notification: { title: data.title, body: data.body } } : { webpush: { headers: { Urgency: "high" } } }),
            } }),
          });
          if (response.ok) { sent++; return; }
          const body = await response.text();
          console.error(`FCM send failed [${response.status}]: ${body}`);
          failed++;
          if (!deliveryError) deliveryError = `FCM [${response.status}]: ${body}`;
          if ((response.status === 404 && body.includes("UNREGISTERED")) || (response.status === 400 && body.includes("INVALID_ARGUMENT"))) {
            await sb.from("push_devices").delete().eq("id", device.id).eq("token", device.token);
          }
        } catch { failed++; if (!deliveryError) deliveryError = "Telefon bildirim servisine ulaşılamadı."; }
      }));
      cursor = rows[rows.length - 1]?.id ?? "";
      if (rows.length < 100 || !cursor) break;
    }
    return { sent, failed, configured: true, deliveryError };
  });

/** Removes the in-app announcement; already delivered OS notifications cannot be recalled. */
export const adminDeleteAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((input: { pin: string; id: string }) => z.object({ pin, id: uuid }).parse(input))
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.from("announcements").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
