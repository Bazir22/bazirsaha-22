import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getWebPushConfig, listAnnouncements } from "@/lib/notifications.functions";
import { enablePush, disablePush, pushMessages } from "@/lib/push";

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [nativeUnavailable, setNativeUnavailable] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [seen, setSeen] = useState("");
  const query = useQuery({ queryKey: ["announcements"], queryFn: () => listAnnouncements(), staleTime: 15000, refetchInterval: 60000, refetchOnWindowFocus: true });
  const pushConfig = useQuery({ queryKey: ["web-push-config"], queryFn: () => getWebPushConfig(), enabled: open, staleTime: 60000 });
  useEffect(() => { setSeen(localStorage.getItem("hs_seen_announcement") ?? ""); }, []);
  const latest = query.data?.[0]?.id;
  const unread = Boolean(latest && seen !== latest);
  return <Popover open={open} onOpenChange={value => {
    setOpen(value);
    if (value && latest) { setSeen(latest); localStorage.setItem("hs_seen_announcement", latest); }
  }}>
    <PopoverTrigger asChild><Button variant="ghost" size="icon" aria-label="Bildirimler" title="Bildirimler" className="relative shrink-0"><Bell className="size-5" />{unread && <span className="absolute right-2 top-2 size-2 rounded-full bg-primary" />}</Button></PopoverTrigger>
    <PopoverContent align="end" className="w-96 max-w-[calc(100vw-2rem)] rounded-lg bg-card p-0">
      <div className="flex items-center gap-2 border-b border-border p-4"><Bell className="size-4 text-primary" /><h2 className="font-display text-xl font-bold uppercase">Bildirimler</h2></div>
      <div className="max-h-[45dvh] overflow-y-auto p-4">
        {query.isPending && <Loader2 className="mx-auto size-5 animate-spin" />}
        {query.isError && <p role="alert" className="text-sm text-destructive">Duyurular alınamadı.</p>}
        {query.data?.length === 0 && <p className="text-sm text-muted-foreground">Henüz duyuru yok.</p>}
        <ul className="space-y-4">{query.data?.map(item => <li key={item.id} className="border-b border-border pb-3 last:border-0 last:pb-0"><h3 className="break-words text-sm font-bold">{item.title}</h3><p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.body}</p><time className="mt-2 block text-[10px] text-muted-foreground">{new Date(item.created_at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time></li>)}</ul>
      </div>
      <div className="space-y-2 border-t border-border p-4"><Button variant={enabled ? "outline" : "hero"} size="sm" className="w-full" disabled={busy || pushConfig.isLoading} onClick={async () => {
        setBusy(true);
        try {
          if (enabled) { await disablePush(); setEnabled(false); setMessage("Bu cihazın telefon bildirimleri kapatıldı."); }
          else { const status = await enablePush(() => { void query.refetch(); }, pushConfig.data); setEnabled(status === "registered"); setNativeUnavailable(status === "native-unavailable"); setMessage(pushMessages[status]); }
        } catch (error) { setMessage(error instanceof Error ? error.message : "Bildirim kaydı tamamlanamadı."); }
        finally { setBusy(false); }
      }}>{busy ? <Loader2 className="animate-spin" /> : enabled ? <BellOff /> : <Bell />}{enabled ? "Telefon bildirimlerini kapat" : "Telefon bildirimlerini aç"}</Button>{nativeUnavailable && <Button asChild variant="outline" size="sm" className="w-full"><a href="intent://bazirsaha-22.lovable.app/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fbazirsaha-22.lovable.app%2F;end">Chrome’da aç</a></Button>}{message && <p role="status" className="break-words text-xs leading-relaxed text-muted-foreground">{message}</p>}</div>
    </PopoverContent>
  </Popover>;
}
