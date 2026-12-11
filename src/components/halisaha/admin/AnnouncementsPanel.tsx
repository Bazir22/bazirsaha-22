import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { adminSendAnnouncement } from "@/lib/admin.functions";
import { webPushConfigured } from "@/lib/push";
import { getWebPushConfig } from "@/lib/notifications.functions";
import { useAdmin } from "../AdminGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function AnnouncementsPanel() {
  const { pin, handleError } = useAdmin();
  const send = useServerFn(adminSendAnnouncement);
  const qc = useQueryClient();
  const pushConfig = useQuery({ queryKey: ["web-push-config"], queryFn: () => getWebPushConfig(), staleTime: 60000 });
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  return <section className="space-y-4 border-y border-border py-5">
    <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase"><BellRing className="size-5 text-primary" />Tümüne Bildirim Gönder</h2>
    <form className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] lg:items-end" onSubmit={async event => {
      event.preventDefault(); if (busy || !title.trim() || !body.trim()) return;
      setBusy(true); setResult("");
      try {
        const response = await send({ data: { pin, title: title.trim(), body: body.trim() } });
        await qc.invalidateQueries({ queryKey: ["announcements"] });
        setTitle(""); setBody("");
        setResult(response.configured ? `Duyuru kaydedildi. ${response.sent} telefona gönderildi, ${response.failed} gönderilemedi.${response.deliveryError ? ` ${response.deliveryError}` : ""}` : "Duyuru kaydedildi; telefon gönderimi için Firebase bağlantısını tamamla.");
        toast.success("Duyuru yayınlandı");
      } catch (error) { handleError(error); }
      finally { setBusy(false); }
    }}>
      <div className="space-y-2"><Label htmlFor="announcement-title">Başlık</Label><Input id="announcement-title" value={title} onChange={e => setTitle(e.target.value)} maxLength={80} required /></div>
      <div className="space-y-2"><Label htmlFor="announcement-body">Mesaj</Label><Textarea id="announcement-body" value={body} onChange={e => setBody(e.target.value)} maxLength={1000} required className="min-h-20" /></div>
      <Button type="submit" variant="hero" disabled={busy || !title.trim() || !body.trim()}>{busy ? <Loader2 className="animate-spin" /> : <Send />}Gönder</Button>
    </form>
    {result && <p role="status" className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{result}</p>}
    <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Telefon bildirim ayarları</summary><div className="mt-3 space-y-2 leading-relaxed">
      <p>Firebase bağlantısı: Lovable → Connectors → Firebase Cloud Messaging. Web için “Include web push” seçeneğinde Web API Key, App ID ve public VAPID key alanlarını tamamla. {pushConfig.isPending ? "Web ayarları kontrol ediliyor." : webPushConfigured(pushConfig.data) ? "Web ayarları hazır." : "Web ayarları henüz eksik."}</p>
      <p>iPhone: iOS 16.4 ve üstünde Safari → Ana Ekrana Ekle; uygulama simgesinden açıp zilden izin ver. Önizleme içinden izin istenemez.</p>
      <p>Android APK: Capacitor Android projesine aynı Firebase projesinin google-services.json dosyasını ekle, Push Notifications eklentisini eşitle ve APK’yı yeniden oluştur. Bu site güncellemesi tek başına APK üretmez.</p>
      <p>Özel anahtarları mesajlara veya site koduna ekleme. Firebase bağlantısı gönderim anahtarlarını güvenle sağlar; bağlantı değişikliğinden sonra siteyi yeniden yayınla.</p>
    </div></details>
  </section>;
}
