import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getLastName, setLastName } from "@/lib/device";
import { detectKind } from "@/lib/media";
import type { MatchSummary } from "@/lib/matches.functions";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const MAX_MB = 50;

export function AddMediaSheet({
  open,
  onOpenChange,
  matches,
  defaultMatchId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  matches: MatchSummary[];
  defaultMatchId?: string;
}) {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"link" | "file">("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [by, setBy] = useState("");
  const [matchId, setMatchId] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setUrl("");
    setFile(null);
    setBy(getLastName());
    setMatchId(defaultMatchId ?? "");
  }, [open, defaultMatchId]);

  const save = useMutation({
    mutationFn: async () => {
      let storagePath: string | null = null;
      let finalUrl: string | null = url.trim() || null;
      let kind = finalUrl ? detectKind(finalUrl) : "link";
      if (mode === "file") {
        if (!file) throw new Error("Bir video seç");
        if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Video en fazla ${MAX_MB} MB olabilir`);
        const ext = (file.name.split(".").pop() ?? "mp4").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "mp4";
        storagePath = `${crypto.randomUUID()}.${ext.length < 2 ? "mp4" : ext}`;
        const { error } = await supabase.storage.from("media").upload(storagePath, file, {
          contentType: file.type || "video/mp4",
          upsert: false,
        });
        if (error) throw new Error("Yükleme başarısız: " + error.message);
        finalUrl = null;
        kind = "video";
      }
      const { error } = await supabase.rpc("add_media", {
        p_title: title.trim(),
        p_url: finalUrl as string,
        p_storage_path: storagePath as string,
        p_kind: kind,
        p_added_by: by.trim(),
        p_match_id: (matchId || null) as string,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      if (by.trim()) setLastName(by.trim());
      toast.success("Paylaşıldı! 🎬");
      qc.invalidateQueries({ queryKey: ["media"] });
      qc.invalidateQueries({ queryKey: ["match"] });
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const valid = title.trim().length > 0 && (mode === "file" ? !!file : /^https:\/\//.test(url.trim()));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[92dvh] max-w-lg flex-col gap-0 rounded-t-3xl border-border bg-popover p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <div aria-hidden className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-muted" />
        <SheetHeader className="p-4 text-left">
          <SheetTitle className="font-display text-2xl font-bold uppercase tracking-wide">Gol / Video Paylaş</SheetTitle>
          <SheetDescription>YouTube, Instagram linki yapıştır ya da telefondan video yükle.</SheetDescription>
        </SheetHeader>
        <form
          className="space-y-4 overflow-y-auto px-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) save.mutate();
          }}
        >
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-1">
            {(
              [
                ["link", "Link", Link2],
                ["file", "Video yükle", Upload],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition-colors",
                  mode === m ? "bg-background text-foreground shadow" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>

          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Başlık (örn: Okan'ın röveşatası)" className="h-12 rounded-2xl" />

          {mode === "link" ? (
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              inputMode="url"
              placeholder="https://youtube.com/... veya https://instagram.com/reel/..."
              className="h-12 rounded-2xl"
            />
          ) : (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-border p-5 text-sm text-muted-foreground hover:border-primary hover:text-primary"
              >
                <Upload className="size-6" />
                {file ? <span className="font-semibold text-foreground">{file.name}</span> : `Video seç (en fazla ${MAX_MB} MB)`}
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Input value={by} onChange={(e) => setBy(e.target.value)} maxLength={40} placeholder="Adın (isteğe bağlı)" className="h-11 rounded-2xl" />
            <select
              value={matchId}
              onChange={(e) => setMatchId(e.target.value)}
              className="h-11 rounded-2xl border border-input bg-background px-3 text-sm"
              aria-label="Hangi maç?"
            >
              <option value="">Maç seçme (genel)</option>
              {matches.map((m) => (
                <option key={m.id} value={m.id}>
                  {formatShortDate(m.match_date)} · {m.title}
                </option>
              ))}
            </select>
          </div>
        </form>
        <SheetFooter className="p-4">
          <Button variant="hero" size="xl" className="w-full" disabled={!valid || save.isPending} onClick={() => save.mutate()}>
            {save.isPending && <Loader2 className="animate-spin" />} Paylaş
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
