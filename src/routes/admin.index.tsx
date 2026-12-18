import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronRight, Lock, Plus, Trash2, Unlock } from "lucide-react";
import { toast } from "sonner";
import { matchesQuery } from "@/lib/queries";
import { useLiveMatches } from "@/hooks/use-live";
import { createMatch, deleteMatch, updateMatch } from "@/lib/admin.functions";
import { AdminGate, AdminLogoutButton, useAdmin } from "@/components/halisaha/AdminGate";
import { AnnouncementsPanel } from "@/components/halisaha/admin/AnnouncementsPanel";
import { MatchForm } from "@/components/halisaha/MatchForm";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDayName, formatShortDate, formatTime } from "@/lib/format";
import { todayIstanbul } from "@/lib/today";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Yönetici Paneli — BAZIRSAHA" },
      { name: "description", content: "Maç oluştur, kayıtları aç/kapat ve kadroları düzenle." },
      { property: "og:title", content: "Yönetici Paneli — BAZIRSAHA" },
      { property: "og:description", content: "Maç oluştur, kayıtları aç/kapat ve kadroları düzenle." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(matchesQuery()),
  component: () => (
    <AdminGate>
      <Dashboard />
    </AdminGate>
  ),
});

function Dashboard() {
  const { pin, handleError } = useAdmin();
  const { data: matches } = useSuspenseQuery(matchesQuery());
  useLiveMatches();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const create = useServerFn(createMatch);
  const update = useServerFn(updateMatch);
  const remove = useServerFn(deleteMatch);
  const [showForm, setShowForm] = useState(matches.length === 0);
  const [busy, setBusy] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const sorted = [...matches].sort((a, b) =>
    (b.match_date + b.match_time).localeCompare(a.match_date + a.match_time),
  );
  const today = todayIstanbul();

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 pb-16 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Yönetici</p>
          <h1 className="font-display text-4xl font-extrabold uppercase leading-none">Maç Paneli</h1>
        </div>
        <AdminLogoutButton />
      </div>

      <nav className="flex flex-wrap gap-2" aria-label="Yönetici bölümleri">
        <Button asChild variant="secondary"><Link to="/admin/kullanicilar">Kullanıcılar</Link></Button>
        <Button asChild variant="secondary"><Link to="/admin/gol-kralligi">Gol Krallığı</Link></Button>
        <Button asChild variant="secondary"><Link to="/admin/puanlar">Puanlar</Link></Button>
      </nav>

      <AnnouncementsPanel />

      <section className="overflow-hidden rounded-2xl border border-border bg-card-gradient shadow-card">
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="flex w-full items-center justify-between p-5 text-left"
        >
          <span className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-lime-gradient text-primary-foreground shadow-glow">
              <Plus className="size-5" />
            </span>
            <span className="font-display text-2xl font-bold uppercase">Yeni Maç Oluştur</span>
          </span>
          <ChevronDown className={cn("size-5 transition-transform", showForm && "rotate-180")} />
        </button>
        {showForm && (
          <div className="border-t border-border p-5">
            <MatchForm
              key={formKey}
              submitLabel="Maçı Oluştur"
              busy={busy}
              initial={{
                title: "Halı Saha Maçı",
                field_name: "",
                location: "",
                match_date: todayIstanbul(1),
                match_time: "21:00",
                capacity: 14,
                notes: "",
              }}
              onSubmit={async (values) => {
                setBusy(true);
                try {
                  const { id } = await create({ data: { pin, match: values } });
                  toast.success("Maç oluşturuldu, kayıtlar açık!");
                  setFormKey((k) => k + 1);
                  setShowForm(false);
                  await qc.invalidateQueries({ queryKey: ["matches"] });
                  navigate({ to: "/admin/mac/$matchId", params: { matchId: id } });
                } catch (e) {
                  handleError(e);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-xl font-bold uppercase tracking-wide">Tüm maçlar</h2>
        {sorted.length === 0 && <p className="text-sm text-muted-foreground">Henüz maç yok.</p>}
        {sorted.map((m) => (
          <div
            key={m.id}
            className={cn("rounded-2xl border border-border bg-card p-3", m.match_date < today && "opacity-60")}
          >
            <div className="flex items-center gap-3">
              <div className="flex w-14 shrink-0 flex-col items-center rounded-2xl bg-secondary py-1.5">
                <span className="text-[10px] font-bold uppercase text-primary">{formatDayName(m.match_date)}</span>
                <span className="font-display text-lg font-bold leading-tight">{formatShortDate(m.match_date)}</span>
              </div>
              <Link to="/admin/mac/$matchId" params={{ matchId: m.id }} className="min-w-0 flex-1">
                <p className="truncate font-semibold">{m.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatTime(m.match_time)} · {m.field_name} ·{" "}
                  <span className="font-bold text-foreground">
                    {m.main_count}/{m.capacity}
                  </span>
                  {m.bench_count > 0 && <span className="text-warning"> +{m.bench_count} yedek</span>}
                </p>
              </Link>
              <Link
                to="/admin/mac/$matchId"
                params={{ matchId: m.id }}
                className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Kadroyu yönet"
              >
                <ChevronRight className="size-5" />
              </Link>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <label className="flex items-center gap-2 text-sm font-semibold">
                <Switch
                  checked={m.is_open}
                  onCheckedChange={async (checked) => {
                    try {
                      await update({ data: { pin, id: m.id, patch: { is_open: checked } } });
                      toast.success(checked ? "Kayıtlar açıldı" : "Kayıtlar kapatıldı");
                      qc.invalidateQueries({ queryKey: ["matches"] });
                    } catch (e) {
                      handleError(e);
                    }
                  }}
                />
                {m.is_open ? (
                  <span className="flex items-center gap-1 text-success">
                    <Unlock className="size-3.5" /> Kayıt açık
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Lock className="size-3.5" /> Kapalı
                  </span>
                )}
              </label>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                    <Trash2 /> Sil
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Maç silinsin mi?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {m.title} ve tüm kadro listesi kalıcı olarak silinir.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Vazgeç</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={async () => {
                        try {
                          await remove({ data: { pin, id: m.id } });
                          toast("Maç silindi");
                          qc.invalidateQueries({ queryKey: ["matches"] });
                        } catch (e) {
                          handleError(e);
                        }
                      }}
                    >
                      Sil
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
