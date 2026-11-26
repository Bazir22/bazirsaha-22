import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AdminGate } from "@/components/halisaha/AdminGate";
import { ScorersPanel } from "@/components/halisaha/admin/ScorersPanel";
import { Button } from "@/components/ui/button";
import { leaderboardsQuery } from "@/lib/queries";

export const Route = createFileRoute("/admin/gol-kralligi")({
  head: () => ({ meta: [
    { title: "Gol Krallığı Yönetimi — BAZIRSAHA" },
    { name: "description", content: "Yöneticiye özel golcü ekleme, gol toplamı düzenleme ve silme." },
    { property: "og:title", content: "Gol Krallığı Yönetimi — BAZIRSAHA" },
    { property: "og:description", content: "BAZIRSAHA gol kayıtlarının yönetimi." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(leaderboardsQuery()),
  component: () => <AdminGate><main className="mx-auto max-w-3xl space-y-5 px-4 pb-16 pt-4">
    <Button asChild variant="ghost" size="sm"><Link to="/admin"><ArrowLeft /> Panel</Link></Button>
    <h1 className="font-display text-3xl font-extrabold uppercase">Gol Krallığı</h1>
    <ScorersPanel />
  </main></AdminGate>,
});
