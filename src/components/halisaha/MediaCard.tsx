import { ExternalLink, Trash2 } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { MediaItem } from "@/lib/matches.functions";
import { instagramEmbed, youtubeId } from "@/lib/media";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function MediaCard({ item, onDelete }: { item: MediaItem; onDelete?: (() => void) | undefined }) {
  const yt = item.kind === "youtube" && item.url ? youtubeId(item.url) : null;
  const ig = item.kind === "instagram" && item.url ? instagramEmbed(item.url) : null;
  return (
    <article className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
      <div className="bg-scoreboard">
        {yt ? (
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${yt}`}
            title={item.title}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        ) : ig ? (
          <iframe className="h-[560px] w-full" src={ig} title={item.title} loading="lazy" allowFullScreen />
        ) : item.kind === "photo" && item.url ? (
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost" className="h-auto w-full rounded-none p-0" aria-label={`${item.title} fotoğrafını büyüt`}>
                <img src={item.url} alt={item.title} loading="lazy" className="max-h-[480px] w-full object-contain" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[94dvh] w-[calc(100%-2rem)] max-w-5xl overflow-y-auto p-3 pt-10">
              <DialogTitle className="break-words pr-8">{item.title}</DialogTitle>
              <DialogDescription className="sr-only">Fotoğrafın büyük görünümü</DialogDescription>
              <img src={item.url} alt={item.title} className="max-h-[75dvh] w-full object-contain" />
            </DialogContent>
          </Dialog>
        ) : item.kind === "video" && item.url ? (
          <video className="aspect-video w-full bg-scoreboard" src={item.url} controls preload="metadata" playsInline />
        ) : (
          <a
            href={item.url ?? "#"}
            target="_blank"
            rel="noreferrer"
            className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-muted-foreground hover:text-primary"
          >
            <ExternalLink className="size-8" />
            <span className="text-sm font-semibold">Linki aç</span>
          </a>
        )}
      </div>
      <div className="flex items-start gap-3 p-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{item.title}</h3>
          <p className="truncate text-xs text-muted-foreground">
            {item.added_by ? `${item.added_by} ekledi` : "Anonim"}
            {item.match_id && item.match_title && (
              <>
                {" · "}
                <Link to="/mac/$matchId" params={{ matchId: item.match_id }} className="hover:text-primary hover:underline">
                  {item.match_title}
                </Link>
              </>
            )}
          </p>
        </div>
        {item.url && item.kind !== "link" && (
          <Button asChild variant="ghost" size="icon" aria-label="Kaynağında aç">
            <a href={item.url} target="_blank" rel="noreferrer">
              <ExternalLink />
            </a>
          </Button>
        )}
        {onDelete && (
          <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label="Sil" onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
      </div>
    </article>
  );
}
