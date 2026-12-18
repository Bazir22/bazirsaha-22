import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Download, Loader2, Share2, Sparkles, X } from "lucide-react";
import { leaderboardsQuery, playersQuery } from "@/lib/queries";
import { getWrappedStats } from "@/lib/wrapped.functions";
import { renderWrappedImage, type WrappedCardData } from "@/lib/wrapped-image";
import { achievementsFor, playerTiers, topScorers, type PlayerTier } from "@/lib/stats";
import { formatShortDate } from "@/lib/format";
import { getDeviceToken } from "@/lib/device";
import { PlayerAvatar } from "@/components/halisaha/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/wrapped/$playerId")({
  head: () => ({ meta: [{ title: "Wrapped — BAZIRSAHA" }, { name: "description", content: "Oyuncunun BAZIRSAHA yıl özeti." }] }),
  component: WrappedPage,
});

const TIER_LABEL: Record<PlayerTier, string | null> = { new: null, gold: "Altın Çerçeve", silver: "Gümüş Çerçeve", bronze: "Bronz Çerçeve" };
const TIER_COLOR: Record<PlayerTier, string> = { new: "#ffffff", gold: "#facc15", silver: "#cbd5e1", bronze: "#d08a4b" };

const BACKGROUNDS = [
  "linear-gradient(160deg,#052e1b 0%,#0f5132 55%,#1e3a8a 100%)",
  "linear-gradient(160deg,#1e1b4b 0%,#4338ca 60%,#0ea5e9 100%)",
  "linear-gradient(160deg,#7c2d12 0%,#ea580c 60%,#facc15 100%)",
  "linear-gradient(160deg,#3b0764 0%,#9333ea 60%,#f472b6 100%)",
  "linear-gradient(160deg,#064e3b 0%,#059669 60%,#a3e635 100%)",
  "linear-gradient(160deg,#0c4a6e 0%,#0369a1 55%,#22d3ee 100%)",
  "linear-gradient(160deg,#052e1b 0%,#0f5132 55%,#1e3a8a 100%)",
];

function useCountUp(target: number, run: boolean) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || target <= 0) { setValue(target); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 900);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run]);
  return value;
}

function Big({ value, active, decimals = 0 }: { value: number; active: boolean; decimals?: number }) {
  const shown = useCountUp(decimals ? Math.round(value * 10) : value, active);
  return <span className="font-display text-[7rem] font-extrabold leading-none tabular-nums drop-shadow-lg sm:text-[8rem]">{decimals ? (shown / 10).toFixed(1) : shown}</span>;
}

function WrappedPage() {
  const { playerId } = Route.useParams();
  const players = useQuery(playersQuery());
  const board = useQuery(leaderboardsQuery());
  const stats = useQuery({ queryKey: ["wrapped", playerId], queryFn: () => getWrappedStats({ data: { playerId, token: getDeviceToken() } }), staleTime: 30_000, retry: false });
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const year = new Date().getFullYear();

  const player = players.data?.find((p) => p.player_id === playerId);
  const name = player?.name ?? "Oyuncu";

  const model = useMemo(() => {
    if (!board.data || !stats.data || !player) return null;
    const s = stats.data;
    const goals = board.data.goals.filter((g) => g.player_id === playerId);
    const totalGoals = goals.reduce((sum, g) => sum + g.goals, 0);
    const scorers = topScorers(board.data.goals);
    const kingRank = scorers.findIndex((r) => r.player_id === playerId) + 1;
    const rating = board.data.ratings.find((r) => r.player_id === playerId);
    const eligible = board.data.ratings.filter((r) => r.player_id && r.votes >= 5).sort((a, b) => b.avg_score - a.avg_score);
    const ratingRank = eligible.findIndex((r) => r.player_id === playerId) + 1;
    const tier: PlayerTier = playerTiers(board.data.ratings).get(playerId) ?? "new";
    const badges = achievementsFor({ player_id: playerId, player_name: name, goals: board.data.goals, ratings: board.data.ratings, participations: Math.min(25, s.matches) });
    const earned = badges.filter((b) => b.earned);
    return { s, totalGoals, kingRank, rating, ratingRank, tier, badges, earned, eligibleCount: eligible.length };
  }, [board.data, stats.data, player, playerId, name]);

  const slides = useMemo(() => {
    if (!model) return [] as { key: string; node: (active: boolean) => ReactNode }[];
    const { s, totalGoals, kingRank, rating, ratingRank, tier, badges, earned, eligibleCount } = model;
    const list: { key: string; node: (active: boolean) => ReactNode }[] = [];
    const wrap = (children: ReactNode) => <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center animate-pop-in">{children}</div>;
    const small = (t: string) => <p className="text-sm font-semibold uppercase tracking-widest text-white/75">{t}</p>;

    list.push({ key: "intro", node: () => wrap(<>
      {small(`BAZIRSAHA Wrapped ${year}`)}
      <PlayerAvatar name={name} playerId={playerId} url={player?.avatar_url} className="my-3 size-32 text-4xl" />
      <h1 className="font-display text-5xl font-extrabold uppercase leading-none">{name}</h1>
      <p className="mt-2 text-white/80">Bu sezon sahada neler yaptığına bakalım mı?</p>
    </>) });

    list.push({ key: "matches", node: (active) => wrap(<>
      {small("Sahadaydın")}
      <Big value={s.matches} active={active} />
      <p className="text-xl font-bold">maç oynadın</p>
      {s.firstMatchDate && <p className="text-sm text-white/80">İlk maçın {formatShortDate(s.firstMatchDate)} tarihindeydi.</p>}
      {s.wins + s.draws + s.losses > 0 && <p className="mt-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold">{s.wins} galibiyet · {s.draws} beraberlik · {s.losses} mağlubiyet</p>}
    </>) });

    list.push({ key: "goals", node: (active) => wrap(<>
      {small("Fileleri sarstın")}
      <Big value={totalGoals} active={active} />
      <p className="text-xl font-bold">{totalGoals === 1 ? "gol attın" : "gol attın"}</p>
      {totalGoals === 0 && <p className="text-sm text-white/80">Henüz gol sevinci yok, sıradaki maç senin!</p>}
      {s.bestMatch && <p className="text-sm text-white/80">En golcü maçın: {s.bestMatch.title} ({formatShortDate(s.bestMatch.date)}) — {s.bestMatch.goals} gol</p>}
      {kingRank > 0 && kingRank <= 3 && <p className="mt-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold">Gol krallığında {kingRank}. sıradasın</p>}
    </>) });

    list.push({ key: "rating", node: (active) => wrap(<>
      {small("Arkadaşların seni böyle gördü")}
      {rating && rating.votes > 0 ? <>
        <Big value={rating.avg_score} active={active} decimals={1} />
        <p className="text-xl font-bold">puan ortalaman</p>
        <p className="text-sm text-white/80">{rating.votes} oy · {rating.motm} kez Maçın Adamı</p>
        {ratingRank > 0 && <p className="text-sm text-white/80">{eligibleCount} oyuncu arasında {ratingRank}. sıradasın</p>}
        {TIER_LABEL[tier] ? <p className="mt-2 rounded-full px-4 py-1.5 text-sm font-extrabold text-black" style={{ background: TIER_COLOR[tier] }}>{TIER_LABEL[tier]}</p>
          : <p className="mt-2 rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold">Çerçeve için 5 oy lazım ({Math.min(5, rating.votes)}/5)</p>}
      </> : <p className="text-xl font-bold">Henüz puanlanmadın. Maç sonu puanlamalar gelince burada görünecek.</p>}
    </>) });

    if (s.topMate) {
      const mate = s.topMate;
      list.push({ key: "mate", node: () => wrap(<>
        {small("Ortağın")}
        <h2 className="font-display text-5xl font-extrabold uppercase leading-none">{mate.name}</h2>
        <p className="mt-2 text-xl font-bold">{mate.count} maçta aynı takımdaydınız</p>
        <p className="text-sm text-white/80">Sahada en çok birlikte koştuğun kişi.</p>
      </>) });
    }

    list.push({ key: "badges", node: () => wrap(<>
      {small("Vitrinin")}
      <p className="font-display text-7xl font-extrabold leading-none">{earned.length}<span className="text-3xl text-white/70">/{badges.length}</span></p>
      <p className="text-xl font-bold">rozet kazandın</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {earned.slice(0, 8).map((b) => <span key={b.id} className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">{b.name}</span>)}
        {earned.length === 0 && <span className="text-sm text-white/80">İlk rozetin için sahaya çık!</span>}
      </div>
    </>) });

    list.push({ key: "final", node: () => wrap(<>
      {small(`BAZIRSAHA ${year}`)}
      <h2 className="font-display text-5xl font-extrabold uppercase leading-none">{name}</h2>
      <p className="mt-1 text-white/80">Özetin hazır. Arkadaşlarınla paylaş!</p>
      <div className="mt-3 grid w-full grid-cols-2 gap-2 text-center">
        {[[String(s.matches), "Maç"], [String(totalGoals), "Gol"], [rating && rating.votes > 0 ? rating.avg_score.toFixed(1) : "—", "Puan"], [`${earned.length}/${badges.length}`, "Rozet"]].map(([v, l]) => <div key={l} className="rounded-2xl bg-white/15 py-3"><div className="font-display text-3xl font-extrabold">{v}</div><div className="text-xs font-semibold uppercase text-white/75">{l}</div></div>)}
      </div>
    </>) });
    return list;
  }, [model, name, playerId, player?.avatar_url, year]);

  const last = slides.length - 1;
  const next = () => setIndex((i) => Math.min(last, i + 1));
  const prev = () => setIndex((i) => Math.max(0, i - 1));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "ArrowRight") next(); if (e.key === "ArrowLeft") prev(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function makeBlob() {
    if (!model) throw new Error("Veri hazır değil.");
    const { s, totalGoals, rating, tier, badges, earned } = model;
    const data: WrappedCardData = {
      year, name, avatarUrl: player?.avatar_url, matches: s.matches, goals: totalGoals,
      average: rating && rating.votes > 0 ? rating.avg_score : null, badges: earned.length, badgesTotal: badges.length,
      tierLabel: TIER_LABEL[tier], tierColor: TIER_COLOR[tier], teammate: s.topMate?.name ?? null,
      record: s.wins + s.draws + s.losses > 0 ? `${s.wins} G · ${s.draws} B · ${s.losses} M` : null,
    };
    return renderWrappedImage(data);
  }

  async function save() {
    setBusy(true); setNote(null);
    try {
      const blob = await makeBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `bazirsaha-wrapped-${name.toLocaleLowerCase("tr-TR").replace(/\s+/g, "-")}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setNote("Görsel indirildi.");
    } catch (e) { setNote(e instanceof Error ? e.message : "Görsel oluşturulamadı."); } finally { setBusy(false); }
  }

  async function share() {
    setBusy(true); setNote(null);
    try {
      const blob = await makeBlob();
      const file = new File([blob], "bazirsaha-wrapped.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `${name} — BAZIRSAHA Wrapped ${year}` });
      else { setNote("Bu cihaz doğrudan paylaşımı desteklemiyor, görseli indirip paylaşabilirsin."); }
    } catch (e) { if (!(e instanceof DOMException && e.name === "AbortError")) setNote("Paylaşılamadı, görseli indirmeyi dene."); } finally { setBusy(false); }
  }

  const loading = players.isPending || board.isPending || stats.isPending;
  const failed = players.isError || board.isError || stats.isError;

  return <main className="mx-auto flex max-w-md flex-col items-center px-4 pb-28 pt-6">
    {loading ? <div className="flex items-center gap-2 py-24 text-sm text-muted-foreground" role="status"><Loader2 className="size-4 motion-safe:animate-spin" /> Wrapped hazırlanıyor</div>
      : failed ? <div className="space-y-3 py-20 text-center"><p className="text-sm text-destructive">{stats.isError ? "Wrapped yalnızca oyuncunun maç kaydını oluşturduğun cihazda açılır." : "Wrapped yüklenemedi."}</p><Button variant="outline" onClick={() => { void players.refetch(); void board.refetch(); void stats.refetch(); }}>Tekrar dene</Button></div>
      : !player ? <div className="space-y-3 py-20 text-center"><p className="font-display text-2xl font-bold uppercase">Oyuncu bulunamadı</p><Button asChild variant="hero"><Link to="/">Ana sayfa</Link></Button></div>
      : stats.data && stats.data.matches === 0 ? <div className="space-y-3 py-20 text-center"><p className="font-display text-2xl font-bold uppercase">Henüz oynanmış maçın yok</p><p className="text-sm text-muted-foreground">İlk maçından sonra Wrapped'ın burada hazır olacak.</p><Button asChild variant="hero"><Link to="/">Maçlara bak</Link></Button></div>
      : <>
        <div className="relative h-[min(68dvh,620px)] w-full select-none overflow-hidden rounded-3xl text-white shadow-2xl" style={{ background: BACKGROUNDS[index % BACKGROUNDS.length] }}>
          <div className="absolute inset-x-3 top-3 z-10 flex gap-1" aria-hidden="true">
            {slides.map((s, i) => <span key={s.key} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"><span className={cn("block h-full bg-white transition-all duration-300", i <= index ? "w-full" : "w-0")} /></span>)}
          </div>
          <Button asChild variant="ghost" size="icon" className="absolute right-2 top-6 z-20 text-white hover:bg-white/15"><Link to="/" aria-label="Kapat"><X /></Link></Button>
          <div key={slides[index]?.key} className="h-full pt-8">{slides[index]?.node(true)}</div>
          <button type="button" aria-label="Önceki" onClick={prev} className="absolute inset-y-14 left-0 w-1/3" />
          <button type="button" aria-label="Sonraki" onClick={next} className="absolute inset-y-14 right-0 w-2/3" />
        </div>
        <div className="mt-4 flex w-full items-center justify-between gap-2">
          <Button variant="glass" size="icon" onClick={prev} disabled={index === 0} aria-label="Önceki"><ChevronLeft /></Button>
          <span className="text-xs font-semibold text-muted-foreground">{index + 1} / {slides.length}</span>
          <Button variant="glass" size="icon" onClick={next} disabled={index === last} aria-label="Sonraki"><ChevronRight /></Button>
        </div>
        {index === last && <div className="mt-4 grid w-full grid-cols-2 gap-2 animate-pop-in">
          <Button variant="hero" onClick={save} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Download />} Görseli kaydet</Button>
          <Button variant="glass" onClick={share} disabled={busy}><Share2 /> Paylaş</Button>
        </div>}
        {note && <p className="mt-3 text-center text-xs text-muted-foreground" role="status">{note}</p>}
        {index !== last && <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground"><Sparkles className="size-3" /> Ekrana dokunarak ilerle</p>}
      </>}
  </main>;
}
