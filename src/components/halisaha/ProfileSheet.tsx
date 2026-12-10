import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Loader2, UserRound } from "lucide-react";
import { useDevice } from "@/hooks/use-device";
import { matchesQuery, matchQuery } from "@/lib/queries";
import { formatShortDate, formatTime } from "@/lib/format";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { PlayerAvatar } from "./PlayerAvatar";

export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { mine, lastName } = useDevice();
  const { data: matches = [] } = useQuery({ ...matchesQuery(), enabled: open });
  const entries = useQueries({ queries: matches.map(m => ({ ...matchQuery(m.id), enabled: open && mine.length > 0 })) });
  const memberships = entries.flatMap(q => q.data ? q.data.signups.filter(s => mine.includes(s.id)).map(s => ({ signup: s, match: q.data?.match })) : []);
  const player = memberships.find(m => m.signup.player_name === lastName)?.signup ?? memberships[0]?.signup;
  const loading = mine.length > 0 && entries.some(q => q.isLoading);
  const error = entries.some(q => q.isError);
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent className="border-border bg-background">
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2 font-display text-3xl uppercase"><UserRound className="text-primary" /> Profil</SheetTitle>
        <SheetDescription>Oyuncu ve maç bilgilerin</SheetDescription>
      </SheetHeader>
      <div className="mt-8 flex items-center gap-4">
        <PlayerAvatar name={player?.player_name ?? (lastName || "Oyuncu")} playerId={player?.player_id} url={player?.avatar_url} className="size-16 text-2xl" />
        <div><h2 className="font-display text-2xl font-bold">{player?.player_name ?? (lastName || "Oyuncu")}</h2><p className="text-sm text-muted-foreground">BAZIRSAHA</p></div>
      </div>
      <h3 className="mt-8 mb-3 font-display text-xl font-bold uppercase">Maçlarım</h3>
      {loading ? <Loader2 aria-label="Maçlar yükleniyor" className="animate-spin text-primary" /> : error ? <p className="text-sm text-destructive">Maçların yüklenemedi. Tekrar açarak deneyebilirsin.</p> : memberships.length > 0 ? <div className="space-y-3">{memberships.map(({ signup, match }) => match ? <Button key={signup.id} asChild variant="glass" className="h-auto w-full justify-start py-3">
        <Link to="/mac/$matchId" params={{ matchId: match.id }} onClick={() => onOpenChange(false)}><CalendarDays className="text-primary" /><span className="min-w-0 whitespace-normal"><span className="block">{match.title}</span><span className="block text-xs text-muted-foreground">{formatShortDate(match.match_date)} · {formatTime(match.match_time)} · {signup.is_substitute ? "Yedek" : signup.team === "blue" ? "Mavi takım" : "Kırmızı takım"}</span></span></Link>
      </Button> : null)}</div> : <div className="space-y-4"><p className="text-sm text-muted-foreground">Henüz bu cihazdan katıldığın maç yok.</p><Button asChild variant="hero" className="w-full"><Link to="/" onClick={() => onOpenChange(false)}>Maçlara bak <CalendarDays /></Link></Button></div>}
    </SheetContent>
  </Sheet>;
}