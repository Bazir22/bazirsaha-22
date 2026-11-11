import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clapperboard, Plus } from "lucide-react";
import { toast } from "sonner";
import { matchesQuery, mediaQuery } from "@/lib/queries";
import { useLiveTables } from "@/hooks/use-live";
import { useAdminPin } from "@/hooks/use-admin";
import { adminDeleteMedia } from "@/lib/admin.functions";
import { MediaCard } from "@/components/halisaha/MediaCard";
import { AddMediaSheet } from "@/components/halisaha/AddMediaSheet";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/medya")({
  head: () => ({
    meta: [
      { title: "Medya / Goller — BAZIRSAHA" },
      { name: "description", content: "Halı sahadaki en güzel goller ve anlar: YouTube, Instagram linkleri ve yüklenen videolar." },
      { property: "og:title", content: "Medya / Goller — BAZIRSAHA" },
      { property: "og:description", content: "Halı sahadaki en güzel goller ve anlar: YouTube, Instagram linkleri ve yüklenen videolar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(mediaQuery()),
  component: MediaPage,
});

function MediaPage() {
  const { data: items } = useSuspenseQuery(mediaQuery());
  useLiveTables(["media"], ["media"]);
  const [open, setOpen] = useState(false);
  const { data: matches = [] } = useQuery({ ...matchesQuery(), enabled: open });
  const { pin, setPin } = useAdminPin();
  const remove = useServerFn(adminDeleteMedia);
  const qc = useQueryClient();

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 pb-16 pt-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-primary">Gruptan</p>
          <h1 className="flex items-center gap-2 font-display text-4xl font-extrabold uppercase leading-none sm:text-5xl">
            <Clapperboard className="size-8 text-primary" /> Medya / Goller
          </h1>
        </div>
        <Button variant="hero" onClick={() => setOpen(true)}>
          <Plus /> Paylaş
        </Button>
      </header>

      {items.length === 0 ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full rounded-3xl border border-dashed border-border p-10 text-center transition-colors hover:border-primary"
        >
          <Clapperboard className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 font-display text-xl font-bold uppercase">Henüz video yok</p>
          <p className="mt-1 text-sm text-muted-foreground">Haftanın golünü ilk sen paylaş: YouTube / Instagram linki ya da video dosyası.</p>
        </button>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((m) => (
            <MediaCard
              key={m.id}
              item={m}
              onDelete={
                pin
                  ? async () => {
                      if (!confirm("Bu video silinsin mi?")) return;
                      try {
                        await remove({ data: { pin, id: m.id } });
                        toast("Silindi");
                        qc.invalidateQueries({ queryKey: ["media"] });
                      } catch (e) {
                        const msg = e instanceof Error ? e.message : "Silinemedi";
                        if (msg.includes("Hatalı yönetici şifresi")) setPin(null);
                        toast.error(msg);
                      }
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}

      <AddMediaSheet open={open} onOpenChange={setOpen} matches={matches} />
    </main>
  );
}
