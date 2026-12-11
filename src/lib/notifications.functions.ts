import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

// Only Firebase's public browser configuration crosses this boundary.
export const getWebPushConfig = createServerFn({ method: "GET" }).handler(async () => ({
  apiKey: process.env["FIREBASE_MESSAGING_WEB_API_KEY"] ?? "",
  projectId: process.env["FIREBASE_MESSAGING_PROJECT_ID"] ?? "",
  appId: process.env["FIREBASE_MESSAGING_APP_ID"] ?? "",
  vapidKey: process.env["FIREBASE_MESSAGING_VAPID_KEY"] ?? "",
}));

function publicClient(url: string | undefined, key: string | undefined) {
  if (!url || !key) throw new Error("Bildirim bağlantısı kullanılamıyor.");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
      headers.set("apikey", key);
      return fetch(input, { ...init, headers });
    } },
  });
}
export const listAnnouncements = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient(process.env["SUPABASE_URL"], process.env["SUPABASE_PUBLISHABLE_KEY"]);
  const { data, error } = await sb.from("announcements").select("id,title,body,created_at").order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error(error.message);
  return data ?? [];
});
export const pushRegistrationSchema = z.object({ device: z.string().regex(/^[0-9a-f]{48}$/), token: z.string().min(20).max(4096), platform: z.enum(["web", "android"]) });
export const registerPushDevice = createServerFn({ method: "POST" })
  .inputValidator((input: z.infer<typeof pushRegistrationSchema>) => pushRegistrationSchema.parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient(process.env["SUPABASE_URL"], process.env["SUPABASE_PUBLISHABLE_KEY"]);
    const { error } = await sb.rpc("register_push_device", { p_device: data.device, p_token: data.token, p_platform: data.platform });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const removePushDevice = createServerFn({ method: "POST" })
  .inputValidator((input: { device: string }) => z.object({ device: z.string().regex(/^[0-9a-f]{48}$/) }).parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient(process.env["SUPABASE_URL"], process.env["SUPABASE_PUBLISHABLE_KEY"]);
    const { error } = await sb.rpc("remove_push_device", { p_device: data.device });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
