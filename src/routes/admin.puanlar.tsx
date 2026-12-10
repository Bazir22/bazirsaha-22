import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { AdminGate } from "@/components/halisaha/AdminGate";
import { RatingsPanel } from "@/components/halisaha/admin/RatingsPanel";
import { Button } from "@/components/ui/button";
import { matchQuery, matchesQuery } from "@/lib/queries";
import { formatShortDate } from "@/lib/format";

export const Route = createFileRoute("/admin/puanlar")({
  head: () => ({ meta: [
    { title: "Puan Yönetimi — BAZIRSAHA" }, { name: "description", content: "Maç bazında oy ayrıntıları, puan düzenleme, silme ve oy sıfırlama." },
    { property: "og:title", content: "Puan Yönetimi — BAZIRSAHA" }, { property: "og:description", content: "Yalnızca yöneticiye açık maç puanlarının yönetimi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(matchesQuery()),
  component: () => <AdminGate><RatingsPage /></AdminGate>,
});

function RatingsPage() {
  const { data: matches } = useSuspenseQuery(matchesQuery());
  const [selected, setSelected] = useState<string | null>(null);
  const id = selected ?? matches[0]?.id ?? "";
  const { data, isPending, error } = useQuery({ ...matchQuery(id), enabled: id.length > 0 });
  return <main className="mx-auto max-w-6xl space-y-5 px-4 pb-16 pt-4">
    <Button asChild variant="ghost" size="sm"><Link to="/admin"><ArrowLeft /> Panel</Link></Button>
    <h1 className="font-display text-3xl font-extrabold uppercase">Puan Yönetimi</h1>
    <select aria-label="Puanları yönetilecek maç" className="h-11 w-full rounded-2xl border border-input bg-background px-3 text-sm" value={id} onChange={(event) => setSelected(event.target.value)}>
      {matches.map((match) => <option key={match.id} value={match.id}>{formatShortDate(match.match_date)} · {match.title}</option>)}
    </select>
    {!id ? <p className="text-sm text-muted-foreground">Henüz maç yok.</p> : error ? <p role="alert" className="text-destructive">{error.message}</p> : isPending ? <Loader2 className="animate-spin" aria-label="Maç yükleniyor" /> : data && <RatingsPanel key={id} matchId={id} players={data.signups} />}
  </main>;
}
