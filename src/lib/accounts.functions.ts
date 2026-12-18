import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Usernames are mapped to a private synthetic email internally. No email or phone is
// requested from users; Supabase Auth still handles password hashing and sessions.
const usernameSchema = z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_.-]+$/, "Giriş adı yalnızca harf, rakam, ., _ ve - içerebilir.");
const syntheticEmail = (username: string) => `${username.toLowerCase()}@accounts.bazirsaha.invalid`;
const pinSchema = z.string().min(1).max(100);

function assertAdminPin(given: string) {
  const expected = process.env["ADMIN_PIN"];
  if (!expected) throw new Error("Yönetici PIN'i ayarlanmamış.");
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  if (diff !== 0) throw new Error("Yönetici PIN'i hatalı.");
}

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const createUsernameAccount = createServerFn({ method: "POST" })
  .inputValidator((input: { username: string; displayName: string; password: string }) => z.object({
    username: usernameSchema,
    displayName: z.string().trim().min(2).max(32),
    password: z.string().min(6).max(72),
  }).parse(input))
  .handler(async ({ data }) => {
    const sb = await adminClient();
    const email = syntheticEmail(data.username);
    const { data: created, error } = await sb.auth.admin.createUser({
      email,
      password: data.password,
      email_confirm: true,
      user_metadata: { username: data.username.toLowerCase(), display_name: data.displayName, role: "user" },
    });
    if (error) {
      if (/already|registered|exists/i.test(error.message)) throw new Error("Bu giriş adı zaten kullanılıyor.");
      throw new Error(error.message);
    }
    return { id: created.user.id, email };
  });

export const listAccountUsers = createServerFn({ method: "POST" })
  .inputValidator((input: { pin: string }) => z.object({ pin: pinSchema }).parse(input))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const sb = await adminClient();
    const { data: result, error } = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (error) throw new Error(error.message);
    return result.users
      .filter((user) => user.user_metadata?.["role"] !== "system")
      .map((user) => ({
        id: user.id,
        username: String(user.user_metadata?.["username"] ?? user.email?.split("@")[0] ?? ""),
        displayName: String(user.user_metadata?.["display_name"] ?? ""),
        createdAt: user.created_at,
        bannedUntil: user.banned_until ?? null,
      }));
  });

export const adminSetAccountPassword = createServerFn({ method: "POST" })
  .inputValidator((input: { pin: string; userId: string; password: string }) => z.object({
    pin: pinSchema,
    userId: z.string().uuid(),
    password: z.string().min(6).max(72),
  }).parse(input))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const sb = await adminClient();
    const { error } = await sb.auth.admin.updateUserById(data.userId, { password: data.password });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSetAccountBan = createServerFn({ method: "POST" })
  .inputValidator((input: { pin: string; userId: string; banned: boolean }) => z.object({
    pin: pinSchema, userId: z.string().uuid(), banned: z.boolean(),
  }).parse(input))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const sb = await adminClient();
    const { error } = await sb.auth.admin.updateUserById(data.userId, {
      ban_duration: data.banned ? "876000h" : "none",
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteAccount = createServerFn({ method: "POST" })
  .inputValidator((input: { pin: string; userId: string }) => z.object({ pin: pinSchema, userId: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const sb = await adminClient();
    const { error } = await sb.auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
