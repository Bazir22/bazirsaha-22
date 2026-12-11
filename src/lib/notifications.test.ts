import { beforeEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ touched: false }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate: (input: unknown) => unknown = x => x;
  const builder = { inputValidator(fn: (input: unknown) => unknown) { validate = fn; return builder; }, handler(fn: (input: { data: unknown }) => unknown) { return async ({ data }: { data: unknown }) => fn({ data: validate(data) }); } };
  return builder;
} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => { state.touched = true; throw new Error("Should not access data"); } } }));
import { adminSendAnnouncement } from "./admin.functions";
import { pushRegistrationSchema } from "./notifications.functions";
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
