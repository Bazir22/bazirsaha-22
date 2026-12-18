import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isPlayerPhoto } from "@/lib/player-photo";

// Optional player accounts. Guests keep working exactly as before. An account is linked to ONE
// player: the admin gives that player a password (any password, even a very simple one), and the
// player can then log in from any device to change their own photo and open their own Wrapped.

const uuid = z.string().uuid();
const accessToken = z.string().min(20).max(4000);
const pinSchema = z.string().min(1).max(100);
const passwordSchema = z.string().min(3).max(64);

function assertAdminPin(given: string) {
  const expected = process.env["ADMIN_PIN"];
  if (!expected) throw new Error("Yönetici şifresi henüz ayarlanmadı.");
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  if (diff !== 0) throw new Error("Hatalı yönetici şifresi.");
}

async function requirePlayer(token: string) {
  const { adminClient, playerFromAccessToken } = await import("./accounts.server");
  const player = await playerFromAccessToken(token);
  if (!player) throw new Error("Oturumun sona erdi, tekrar giriş yap.");
  return { sb: await adminClient(), player };
}

/** Which players can log in (ids only, no secrets). Used to fill the login list. */
export const listAccountPlayers = createServerFn({ method: "GET" }).handler(async () => {
  const { listAccountUsers } = await import("./accounts.server");
  return (await listAccountUsers()).map((a) => a.playerId);
});

/** Checks the password on the server and hands back a normal session. Also verifies this device for the player. */
export const accountLogin = createServerFn({ method: "POST" })
  .inputValidator((i: { playerId: string; password: string; deviceToken: string }) =>
    z.object({ playerId: uuid, password: z.string().min(1).max(100), deviceToken: z.string().min(16).max(128) }).parse(i))
  .handler(async ({ data }) => {
    const { accountEmail, authPassword, publicClient, adminClient, sha256Hex } = await import("./accounts.server");
    const signIn = await publicClient().auth.signInWithPassword({ email: accountEmail(data.playerId), password: await authPassword(data.playerId, data.password) });
    if (signIn.error || !signIn.data.session) throw new Error("Şifre hatalı ya da bu oyuncunun hesabı yok.");
    if (signIn.data.user?.app_metadata?.["pending"] === true) throw new Error("Hesabın yönetici onayı bekliyor. Onaylanınca giriş yapabilirsin.");
    const sb = await adminClient();
    const player = await sb.from("players").select("id, name").eq("id", data.playerId).maybeSingle();
    if (player.error || !player.data) throw new Error("Oyuncu bulunamadı.");
    // Logging in proves who you are, so this device may see the player's private stats (Wrapped, participation badges).
    await sb.from("player_devices").upsert({ player_id: data.playerId, token_hash: await sha256Hex(data.deviceToken) }, { onConflict: "player_id,token_hash", ignoreDuplicates: true });
    return {
      session: { access_token: signIn.data.session.access_token, refresh_token: signIn.data.session.refresh_token },
      player: { id: player.data.id, name: player.data.name },
    };
  });

/**
 * Anyone can open the account of an existing player themselves and choose their own password.
 * If this device already joined a match as that player the account is active immediately;
 * otherwise it waits for the admin's approval, so nobody can take over a friend's name.
 */
export const accountRegister = createServerFn({ method: "POST" })
  .inputValidator((i: { playerId: string; password: string; deviceToken: string }) =>
    z.object({ playerId: uuid, password: passwordSchema, deviceToken: z.string().min(16).max(128) }).parse(i))
  .handler(async ({ data }) => {
    const { accountEmail, authPassword, publicClient, adminClient, listAccountUsers, sha256Hex } = await import("./accounts.server");
    const sb = await adminClient();
    const player = await sb.from("players").select("id, name").eq("id", data.playerId).maybeSingle();
    if (player.error || !player.data) throw new Error("Oyuncu bulunamadı.");
    if ((await listAccountUsers()).some((a) => a.playerId === data.playerId)) throw new Error("Bu oyuncu için zaten hesap var. Sen değilsen yöneticiye haber ver.");
    const tokenHash = await sha256Hex(data.deviceToken);
    const proof = await sb.from("player_devices").select("player_id").eq("player_id", data.playerId).eq("token_hash", tokenHash).limit(1).maybeSingle();
    if (proof.error) throw new Error("Hesap açılamadı.");
    const verified = !!proof.data;
    const password = await authPassword(data.playerId, data.password);
    const created = await sb.auth.admin.createUser({
      email: accountEmail(data.playerId), password, email_confirm: true,
      app_metadata: { role: "player", player_id: data.playerId, pending: !verified },
      user_metadata: { display_name: player.data.name },
    });
    if (created.error) throw new Error(/already|registered|exists/i.test(created.error.message) ? "Bu oyuncu için zaten hesap var." : "Hesap açılamadı.");
    if (!verified) return { status: "pending" as const };
    const signIn = await publicClient().auth.signInWithPassword({ email: accountEmail(data.playerId), password });
    if (signIn.error || !signIn.data.session) throw new Error("Hesap açıldı ama giriş yapılamadı, giriş sayfasından dene.");
    return {
      status: "active" as const,
      session: { access_token: signIn.data.session.access_token, refresh_token: signIn.data.session.refresh_token },
      player: { id: player.data.id, name: player.data.name },
    };
  });

/** Step 1 of changing your own photo: a signed upload slot for the logged-in player only. */
export const accountPreparePhoto = createServerFn({ method: "POST" })
  .inputValidator((i: { accessToken: string }) => z.object({ accessToken }).parse(i))
  .handler(async ({ data }) => {
    const { sb, player } = await requirePlayer(data.accessToken);
    const path = `player-photos/${player.id}-${crypto.randomUUID()}.jpg`;
    const result = await sb.storage.from("media").createSignedUploadUrl(path);
    if (result.error) throw new Error("Fotoğraf yüklenemedi.");
    return { path, uploadToken: result.data.token };
  });

/** Step 2: verify the file really is a 400×400 JPEG that belongs to this player, then make it their photo. */
export const accountSavePhoto = createServerFn({ method: "POST" })
  .inputValidator((i: { accessToken: string; path: string }) =>
    z.object({ accessToken, path: z.string().regex(/^player-photos\/[0-9a-f-]{36}-[0-9a-f-]{36}\.jpg$/) }).parse(i))
  .handler(async ({ data }) => {
    const { sb, player } = await requirePlayer(data.accessToken);
    if (!data.path.startsWith(`player-photos/${player.id}-`)) throw new Error("Fotoğraf sana ait değil.");
    const downloaded = await sb.storage.from("media").download(data.path);
    if (downloaded.error) throw new Error("Fotoğraf okunamadı.");
    if (!isPlayerPhoto(new Uint8Array(await downloaded.data.arrayBuffer()))) {
      await sb.storage.from("media").remove([data.path]);
      throw new Error("Fotoğraf 400×400 kare olmalı.");
    }
    const current = await sb.from("players").select("photo_url").eq("id", player.id).maybeSingle();
    const previous = current.data?.photo_url ?? null;
    const updated = await sb.from("players").update({ photo_url: data.path }).eq("id", player.id);
    if (updated.error) {
      await sb.storage.from("media").remove([data.path]);
      throw new Error("Fotoğraf kaydedilemedi.");
    }
    if (previous && previous !== data.path && /^(avatars|player-photos)\//.test(previous)) await sb.storage.from("media").remove([previous]);
    return { ok: true };
  });

// ---- Admin: manage accounts and passwords (guarded by the same ADMIN_PIN) ----

export const adminListAccounts = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string }) => z.object({ pin: pinSchema }).parse(i))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const { listAccountUsers } = await import("./accounts.server");
    return (await listAccountUsers()).map((a) => ({ playerId: a.playerId, pending: a.pending, banned: !!a.bannedUntil && new Date(a.bannedUntil).getTime() > Date.now() }));
  });

/** Creates the player's account or replaces its password. Any password of 3+ characters is accepted. */
export const adminSetPlayerPassword = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; playerId: string; password: string }) => z.object({ pin: pinSchema, playerId: uuid, password: passwordSchema }).parse(i))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const { accountEmail, authPassword, adminClient, listAccountUsers } = await import("./accounts.server");
    const sb = await adminClient();
    const player = await sb.from("players").select("id, name").eq("id", data.playerId).maybeSingle();
    if (player.error || !player.data) throw new Error("Oyuncu bulunamadı.");
    const password = await authPassword(data.playerId, data.password);
    const existing = (await listAccountUsers()).find((a) => a.playerId === data.playerId);
    if (existing) {
      const updated = await sb.auth.admin.updateUserById(existing.userId, { password, ban_duration: "none", app_metadata: { role: "player", player_id: data.playerId, pending: false } });
      if (updated.error) throw new Error("Şifre kaydedilemedi.");
    } else {
      const created = await sb.auth.admin.createUser({
        email: accountEmail(data.playerId), password, email_confirm: true,
        app_metadata: { role: "player", player_id: data.playerId, pending: false },
        user_metadata: { display_name: player.data.name },
      });
      if (created.error) throw new Error("Hesap açılamadı.");
    }
    return { ok: true };
  });

export const adminApproveAccount = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; playerId: string }) => z.object({ pin: pinSchema, playerId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const { adminClient, listAccountUsers } = await import("./accounts.server");
    const existing = (await listAccountUsers()).find((a) => a.playerId === data.playerId);
    if (!existing) throw new Error("Hesap bulunamadı.");
    const updated = await (await adminClient()).auth.admin.updateUserById(existing.userId, { app_metadata: { role: "player", player_id: data.playerId, pending: false } });
    if (updated.error) throw new Error("Hesap onaylanamadı.");
    return { ok: true };
  });

export const adminRemoveAccount = createServerFn({ method: "POST" })
  .inputValidator((i: { pin: string; playerId: string }) => z.object({ pin: pinSchema, playerId: uuid }).parse(i))
  .handler(async ({ data }) => {
    assertAdminPin(data.pin);
    const { adminClient, listAccountUsers } = await import("./accounts.server");
    const existing = (await listAccountUsers()).find((a) => a.playerId === data.playerId);
    if (!existing) return { ok: true };
    const removed = await (await adminClient()).auth.admin.deleteUser(existing.userId);
    if (removed.error) throw new Error("Hesap silinemedi.");
    return { ok: true };
  });
