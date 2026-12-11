import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ touched: false }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate: (input: unknown) => unknown = x => x;
  const builder = { inputValidator(fn: (input: unknown) => unknown) { validate = fn; return builder; }, handler(fn: (input: { data: unknown }) => unknown) { return async ({ data }: { data: unknown } = { data: undefined }) => fn({ data: validate(data) }); } };
  return builder;
} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => { state.touched = true; throw new Error("Should not access data"); } } }));
import { adminSendAnnouncement, adminDeleteAnnouncement } from "./admin.functions";
import { getWebPushConfig, pushRegistrationSchema } from "./notifications.functions";
beforeEach(() => { state.touched = false; vi.stubEnv("ADMIN_PIN", "test-notification-pin"); });
it("only PIN-verified administrators can broadcast announcements", async () => {
  await expect(adminSendAnnouncement({ data: { pin: "wrong", title: "Maç", body: "Saat 21:00" } })).rejects.toThrow("Hatalı yönetici şifresi");
  expect(state.touched).toBe(false);
});
it("device registrations require the existing 48-hex ownership proof", () => {
  expect(pushRegistrationSchema.safeParse({ device: "a".repeat(48), token: "token".repeat(10), platform: "web" }).success).toBe(true);
  expect(pushRegistrationSchema.safeParse({ device: "someone-else", token: "token".repeat(10), platform: "web" }).success).toBe(false);
});
it("both web and Android tokens are accepted without accounts", () => {
  for (const platform of ["web", "android"]) expect(pushRegistrationSchema.safeParse({ device: "a".repeat(48), token: "token".repeat(10), platform }).success).toBe(true);
  expect(pushRegistrationSchema.safeParse({ device: "a".repeat(48), token: "token".repeat(10), platform: "ios-native" }).success).toBe(false);
});
it("exposes only the four public Firebase browser fields, never sending credentials", async () => {
  vi.stubEnv("FIREBASE_MESSAGING_WEB_API_KEY", "public-web-key");
  vi.stubEnv("FIREBASE_MESSAGING_PROJECT_ID", "test-project");
  vi.stubEnv("FIREBASE_MESSAGING_APP_ID", "1:123:web:abc");
  vi.stubEnv("FIREBASE_MESSAGING_VAPID_KEY", "public-vapid-key");
  vi.stubEnv("FIREBASE_MESSAGING_API_KEY", "private-sending-key");
  vi.stubEnv("LOVABLE_API_KEY", "private-gateway-key");
  expect(await getWebPushConfig()).toEqual({ apiKey: "public-web-key", projectId: "test-project", appId: "1:123:web:abc", vapidKey: "public-vapid-key" });
});

it("rejects announcement deletion before accessing data when the PIN is wrong", async () => {
  await expect(adminDeleteAnnouncement({ data: { pin: "wrong", id: "7eb09e95-98bb-4917-b618-8c5a672d47d9" } })).rejects.toThrow("Hatalı yönetici şifresi");
  expect(state.touched).toBe(false);
});
