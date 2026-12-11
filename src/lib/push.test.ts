import { beforeEach, expect, it, vi } from "vitest";
const native = vi.hoisted(() => ({ available: false, requestPermissions: vi.fn(async () => ({ receive: "denied" })) }));
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true, getPlatform: () => "android", isPluginAvailable: () => native.available } }));
vi.mock("@capacitor/push-notifications", () => ({ PushNotifications: { requestPermissions: native.requestPermissions } }));
vi.mock("./notifications.functions", () => ({ registerPushDevice: vi.fn(), removePushDevice: vi.fn() }));
import { enablePush } from "./push";
beforeEach(() => { native.available = false; native.requestPermissions.mockClear(); });
it("does not call the unimplemented Android push plugin", async () => {
  expect(await enablePush(() => {})).toBe("native-unavailable");
  expect(native.requestPermissions).not.toHaveBeenCalled();
});
it("keeps native permission handling when Android push is installed", async () => {
  native.available = true;
  expect(await enablePush(() => {})).toBe("denied");
  expect(native.requestPermissions).toHaveBeenCalledOnce();
});
