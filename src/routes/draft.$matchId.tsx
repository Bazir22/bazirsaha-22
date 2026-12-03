import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { draftQuery } from "@/hooks/use-draft";
import { DraftRoom } from "@/components/halisaha/DraftRoom";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/draft/$matchId")({
  validateSearch: (search: Record<string, unknown>): { token: string } => ({ token: typeof search["token"] === "string" && search["token"].length >= 16 && search["token"].length <= 128 ? search["token"] : "" }),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(draftQuery(params.matchId)),
  head: () => ({ meta: [
    { title: "Canlı Kaptan Draftı — BAZIRSAHA" },
    { name: "description", content: "Kaptanların canlı oyuncu seçimi ve maç takım dizilişleri." },
    { property: "og:title", content: "Canlı Kaptan Draftı — BAZIRSAHA" },
    { property: "og:description", content: "Kaptanların canlı oyuncu seçimi ve maç takım dizilişleri." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" },
  ] }),
  component: DraftPage,
});
function DraftPage() {
  const { matchId } = Route.useParams();
  const { token } = Route.useSearch();
  return <main className="mx-auto max-w-4xl space-y-4 px-4 pb-12 pt-4"><Button asChild variant="ghost" size="sm"><Link to="/mac/$matchId" params={{ matchId }}><ArrowLeft /> Maça dön</Link></Button><DraftRoom matchId={matchId} token={token} /></main>;
}
