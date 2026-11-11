import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { TablesUpdate } from "@/integrations/supabase/types";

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
  .inputValidator((i: { pin: string; id: string; patch: Partial<z.infer<typeof matchFields>> & { is_open?: boolean } }) =>
    z
      .object({ pin, id: uuid, patch: matchFields.partial().extend({ is_open: z.boolean().optional() }) })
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
  .inputValidator((i: { pin: string; matchId: string; name: string; team: "blue" | "red" }) =>
    z.object({ pin, matchId: uuid, name: z.string().min(2).max(40), team: z.enum(["blue", "red"]) }).parse(i),
  )
  .handler(async ({ data }) => {
    assertPin(data.pin, process.env["ADMIN_PIN"]);
    const sb = await admin();
    const { error } = await sb.rpc("admin_add_player", {
      p_match_id: data.matchId,
      p_name: data.name,
      p_team: data.team,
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
