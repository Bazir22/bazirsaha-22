import { useQueries, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CalendarDays, Loader2, LogIn, Sparkles, UserRound } from "lucide-react";
import { useDevice } from "@/hooks/use-device";
import { useAccount } from "@/hooks/use-account";
import { matchesQuery, matchQuery, playersQuery } from "@/lib/queries";
import { formatShortDate, formatTime } from "@/lib/format";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { PlayerAvatar } from "./PlayerAvatar";
import { AchievementsGrid } from "./AchievementsGrid";

export function ProfileSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { mine, lastName } = useDevice();
  const { account } = useAccount();
  const { data: matches = [] } = useQuery({ ...matchesQuery(), enabled: open });
  const entries = useQueries({ queries: matches.map(m => ({ ...matchQuery(m.id), enabled: open && mine.length > 0 })) });
  const memberships = entries.flatMap(q => q.data ? q.data.signups.filter(s => mine.includes(s.id)).map(s => ({ signup: s, match: q.data?.match })) : []);
  const player = memberships.find(m => m.signup.player_name === lastName)?.signup ?? memberships[0]?.signup;
  const knownPlayers = useQuery({ ...playersQuery(), enabled: open && !player });
  const knownPlayer = knownPlayers.data?.find(p => p.name.trim().toLocaleLowerCase("tr-TR") === lastName.trim().toLocaleLowerCase("tr-TR"));
  const playerId = account?.id ?? player?.player_id ?? knownPlayer?.player_id;
  const playerName = account?.name ?? player?.player_name ?? knownPlayer?.name ?? (lastName || "Oyuncu");
  const loading = mine.length > 0 && entries.some(q => q.isLoading);
  const error = entries.some(q => q.isError);
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent className="w-full overflow-y-auto border-border bg-background sm:max-w-md">
      <SheetHeader>
        <SheetTitle className="flex items-center gap-2 font-display text-3xl uppercase"><UserRound className="text-primary" /> Profil</SheetTitle>
        <SheetDescription>Oyuncu ve maç bilgilerin</SheetDescription>
      </SheetHeader>
      <div className="mt-8 flex items-center gap-4">
        <PlayerAvatar name={playerName} playerId={playerId} url={account?.avatarUrl ?? player?.avatar_url ?? knownPlayer?.avatar_url} className="size-16 text-2xl" />
        <div><h2 className="font-display text-2xl font-bold">{playerName}</h2><p className="text-sm text-muted-foreground">BAZIRSAHA</p></div>
      </div>
      {!account && <Button asChild variant="glass" className="mt-6 w-full"><Link to="/hesap" onClick={() => onOpenChange(false)}><LogIn /> Giriş yap</Link></Button>}
      {account && <Button asChild variant="glass" className="mt-6 w-full"><Link to="/hesap" onClick={() => onOpenChange(false)}><UserRound /> Hesabım (fotoğraf değiştir)</Link></Button>}
      {(account?.id ?? player?.player_id) && <Button asChild variant="hero" className="mt-3 w-full"><Link to="/wrapped/$playerId" params={{ playerId: (account?.id ?? player?.player_id)! }} onClick={() => onOpenChange(false)}><Sparkles /> Wrapped'ımı gör</Link></Button>}
      {open && !loading && <AchievementsGrid playerId={playerId} name={playerName} own={!!account || !!player?.player_id} />}
      <h3 className="mt-8 mb-3 font-display text-xl font-bold uppercase">Maçlarım</h3>
      {loading ? <Loader2 aria-label="Maçlar yükleniyor" className="animate-spin text-primary" /> : error ? <p className="text-sm text-destructive">Maçların yüklenemedi. Tekrar açarak deneyebilirsin.</p> : memberships.length > 0 ? <div className="space-y-3">{memberships.map(({ signup, match }) => match ? <Button key={signup.id} asChild variant="glass" className="h-auto w-full justify-start py-3">
        <Link to="/mac/$matchId" params={{ matchId: match.id }} onClick={() => onOpenChange(false)}><CalendarDays className="text-primary" /><span className="min-w-0 whitespace-normal"><span className="block">{match.title}</span><span className="block text-xs text-muted-foreground">{formatShortDate(match.match_date)} · {formatTime(match.match_time)} · {signup.is_substitute ? "Yedek" : signup.team === "blue" ? "Mavi takım" : "Kırmızı takım"}</span></span></Link>
      </Button> : null)}</div> : <div className="space-y-4"><p className="text-sm text-muted-foreground">Henüz bu cihazdan katıldığın maç yok.</p><Button asChild variant="hero" className="w-full"><Link to="/" onClick={() => onOpenChange(false)}>Maçlara bak <CalendarDays /></Link></Button></div>}
    </SheetContent>
  </Sheet>;
}