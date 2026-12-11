import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminSendAnnouncement, adminDeleteAnnouncement } from "@/lib/admin.functions";
import { webPushConfigured } from "@/lib/push";
import { getWebPushConfig, listAnnouncements } from "@/lib/notifications.functions";
import { useAdmin } from "../AdminGate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";

export function AnnouncementsPanel() {
  const { pin, handleError } = useAdmin();
  const send = useServerFn(adminSendAnnouncement);
  const qc = useQueryClient();
  const remove = useServerFn(adminDeleteAnnouncement);
  const announcements = useQuery({ queryKey: ["announcements"], queryFn: () => listAnnouncements(), refetchInterval: 15000, refetchOnWindowFocus: true });
  const [deleting, setDeleting] = useState(false);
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
    <div className="space-y-3">
      <h3 className="font-semibold">Gönderilen Duyurular</h3>
      {announcements.isPending && <Loader2 className="size-5 animate-spin" />}
      {announcements.isError && <p role="alert" className="text-sm text-destructive">Duyurular alınamadı.</p>}
      {announcements.data?.length === 0 && <p className="text-sm text-muted-foreground">Henüz duyuru yok.</p>}
      {announcements.data?.map(item => <div key={item.id} className="flex items-start gap-3 border-b border-border pb-3">
        <div className="min-w-0 flex-1"><p className="break-words font-semibold">{item.title}</p><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.body}</p></div>
        <AlertDialog><AlertDialogTrigger asChild><Button variant="ghost" size="icon" disabled={deleting} className="shrink-0 text-destructive" aria-label={`${item.title} duyurusunu sil`} title="Duyuruyu sil"><Trash2 /></Button></AlertDialogTrigger>
          <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Duyuru silinsin mi?</AlertDialogTitle><AlertDialogDescription>“{item.title}” sitedeki bildirim listesinden kaldırılır. Telefona önceden ulaşan bildirimler geri alınamaz.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel>Vazgeç</AlertDialogCancel><AlertDialogAction disabled={deleting} onClick={async () => {
              setDeleting(true);
              try { await remove({ data: { pin, id: item.id } }); await qc.invalidateQueries({ queryKey: ["announcements"] }); toast.success("Duyuru silindi"); }
              catch (error) { handleError(error); }
              finally { setDeleting(false); }
            }}>Sil</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>)}
    </div>
    <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Telefon bildirim ayarları</summary><div className="mt-3 space-y-2 leading-relaxed">
      <p>Firebase bağlantısı: Lovable → Connectors → Firebase Cloud Messaging. Web için “Include web push” seçeneğinde Web API Key, App ID ve public VAPID key alanlarını tamamla. {pushConfig.isPending ? "Web ayarları kontrol ediliyor." : webPushConfigured(pushConfig.data) ? "Web ayarları hazır." : "Web ayarları henüz eksik."}</p>
      <p>iPhone: iOS 16.4 ve üstünde Safari → Ana Ekrana Ekle; uygulama simgesinden açıp zilden izin ver. Önizleme içinden izin istenemez.</p>
      <p>Android APK: Capacitor Android projesine aynı Firebase projesinin google-services.json dosyasını ekle, Push Notifications eklentisini eşitle ve APK’yı yeniden oluştur. Bu site güncellemesi tek başına APK üretmez.</p>
      <p>Özel anahtarları mesajlara veya site koduna ekleme. Firebase bağlantısı gönderim anahtarlarını güvenle sağlar; bağlantı değişikliğinden sonra siteyi yeniden yayınla.</p>
    </div></details>
  </section>;
}
