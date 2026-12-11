import { getDeviceToken } from "./device";
import { registerPushDevice, removePushDevice } from "./notifications.functions";

export type PushStatus = "registered" | "not-configured" | "unsupported" | "open-in-new-tab" | "denied" | "ios-home-screen" | "native-unavailable";
export const pushMessages: Record<PushStatus, string> = {
  registered: "Bu cihazda bildirimler açık.",
  "native-unavailable": "Bu APK’da telefon bildirim desteği yok. Chrome’da açıp bildirim izni verebilirsin; APK’dan bildirim almak için uygulama yeniden hazırlanmalı.",
  "not-configured": "Web bildirim ayarları eksik. Yönetici Firebase bağlantısında Include web push seçeneğini tamamlamalı.",
  unsupported: "Bu tarayıcı telefon bildirimlerini desteklemiyor.",
  "open-in-new-tab": "Bildirim izni için siteyi ayrı sekmede veya yayınlanan adreste aç.",
  denied: "Bildirim izni kapalı. Tarayıcının site ayarlarından izin verebilirsin.",
  "ios-home-screen": "iPhone’da bildirimler için Safari’den Ana Ekrana Ekle, ardından uygulamayı simgesinden aç (iOS 16.4+).",
};
export type WebPushConfig = { apiKey: string; projectId: string; appId: string; vapidKey: string };
function bundledWebPushConfig(): WebPushConfig {
  return {
    apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] ?? "",
    projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] ?? "",
    appId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] ?? "",
    vapidKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] ?? "",
  };
}
export function webPushConfigured(config: WebPushConfig = bundledWebPushConfig()) {
  return Boolean(config.apiKey && config.projectId && config.appId && config.vapidKey && config.appId.split(":")[1]);
}
export async function enablePush(onNotification: () => void, webConfig: WebPushConfig = bundledWebPushConfig()): Promise<PushStatus> {
  const { Capacitor } = await import("@capacitor/core");
  if (Capacitor.isNativePlatform()) {
    if (Capacitor.getPlatform() !== "android") return "unsupported";
    if (!Capacitor.isPluginAvailable("PushNotifications")) return "native-unavailable";
    const { PushNotifications } = await import("@capacitor/push-notifications");
    const permission = await PushNotifications.requestPermissions();
    if (permission.receive !== "granted") return "denied";
    // Native APK must include google-services.json and sync this plugin before packaging.
    await new Promise<void>(async (resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Telefon bildirim kaydı zaman aşımına uğradı.")), 20000);
      let registration: Awaited<ReturnType<typeof PushNotifications.addListener>> | undefined;
      let error: Awaited<ReturnType<typeof PushNotifications.addListener>> | undefined;
      const cleanup = () => { clearTimeout(timer); void registration?.remove(); void error?.remove(); };
      try {
        registration = await PushNotifications.addListener("registration", token => {
          void registerPushDevice({ data: { device: getDeviceToken(), token: token.value, platform: "android" } }).then(() => { cleanup(); resolve(); }, e => { cleanup(); reject(e); });
        });
        error = await PushNotifications.addListener("registrationError", () => { cleanup(); reject(new Error("Android bildirim ayarları tamamlanmamış.")); });
        await PushNotifications.addListener("pushNotificationReceived", onNotification);
        await PushNotifications.addListener("pushNotificationActionPerformed", () => { window.location.assign("/"); });
        await PushNotifications.register();
      } catch (e) { cleanup(); reject(e); }
    });
    return "registered";
  }
  if (window.top !== window.self) return "open-in-new-tab";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios && !window.matchMedia("(display-mode: standalone)").matches) return "ios-home-screen";
  if (!webPushConfigured(webConfig)) return "not-configured";
  if (!("Notification" in window) || !("serviceWorker" in navigator)) return "unsupported";
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const { isSupported, getMessaging, getToken, onMessage } = await import("firebase/messaging");
  if (!(await isSupported())) return "unsupported";
  const { appId } = webConfig;
  const config = { apiKey: webConfig.apiKey, projectId: webConfig.projectId, appId, messagingSenderId: appId.split(":")[1] ?? "" };
  if (!config.messagingSenderId) return "not-configured";
  const { getApps, initializeApp } = await import("firebase/app");
  const app = getApps().find(a => a.name === "bazirsaha-push") ?? initializeApp(config, "bazirsaha-push");
  // Separate scope preserves the existing offline worker at /sw.js.
  const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${new URLSearchParams(config)}`, { scope: "/push/" });
  const messaging = getMessaging(app);
  const token = await getToken(messaging, { vapidKey: webConfig.vapidKey, serviceWorkerRegistration: registration });
  if (!token) return "denied";
  await registerPushDevice({ data: { device: getDeviceToken(), token, platform: "web" } });
  onMessage(messaging, onNotification);
  return "registered";
}
export async function disablePush() {
  await removePushDevice({ data: { device: getDeviceToken() } });
}
