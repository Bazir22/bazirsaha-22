import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link2, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDeviceToken, getLastName, setLastName } from "@/lib/device";
import { detectKind, isImageFile } from "@/lib/media";
import { prepareMediaUpload } from "@/lib/media-upload.functions";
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
  const prepareUpload = useServerFn(prepareMediaUpload);
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"link" | "file">("link");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [by, setBy] = useState("");
  const [matchId, setMatchId] = useState<string>("");
  const [progress, setProgress] = useState<number | null>(null);

  /** XHR so the upload bar can show real progress (supabase-js uses fetch). */
  const uploadWithProgress = (path: string, uploadToken: string, f: File, contentType: string) =>
    new Promise<void>((resolve, reject) => {
      const base = import.meta.env["VITE_SUPABASE_URL"] as string;
      const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", `${base}/storage/v1/object/upload/sign/media/${path}?token=${encodeURIComponent(uploadToken)}`);
      xhr.setRequestHeader("apikey", key);
      if (!key.startsWith("sb_")) xhr.setRequestHeader("Authorization", `Bearer ${key}`);
      xhr.setRequestHeader("Content-Type", contentType);
      xhr.setRequestHeader("x-upsert", "false");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Yükleme başarısız")));
      xhr.onerror = () => reject(new Error("Yükleme başarısız: ağ hatası"));
      xhr.send(f);
    });

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setUrl("");
    setFile(null);
    setProgress(null);
    if (fileRef.current) fileRef.current.value = "";
    setBy(getLastName());
    setMatchId(defaultMatchId ?? "");
  }, [open, defaultMatchId]);

  const save = useMutation({
    mutationFn: async () => {
      let storagePath: string | null = null;
      let finalUrl: string | null = url.trim() || null;
      let kind = finalUrl ? detectKind(finalUrl) : "link";
      if (mode === "file") {
        if (!file) throw new Error("Bir video veya fotoğraf seç");
        if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Dosya en fazla ${MAX_MB} MB olabilir`);
        const image = isImageFile(file);
        const ext = (file.name.split(".").pop() ?? (image ? "jpg" : "mp4")).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || (image ? "jpg" : "mp4");
        const extension = ext.length < 2 ? (image ? "jpg" : "mp4") : ext;
        const contentType = file.type || (image ? "image/jpeg" : "video/mp4");
        const prepared = await prepareUpload({ data: {
          token: getDeviceToken(), kind: image ? "photo" : "video", extension, contentType, fileSize: file.size,
        } });
        storagePath = prepared.path;
        setProgress(0);
        try {
          await uploadWithProgress(storagePath, prepared.token, file, contentType);
        } finally {
          setProgress(null);
        }
        finalUrl = null;
        kind = image ? "photo" : "video";
      }
      const { error } = await supabase.rpc("add_media", {
        p_title: title.trim(),
        p_url: finalUrl as string,
        p_storage_path: storagePath as string,
        p_kind: kind,
        p_added_by: by.trim(),
        p_match_id: (matchId || null) as string,
        p_token: getDeviceToken(),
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
    <Sheet open={open} onOpenChange={(next) => { if (!save.isPending) onOpenChange(next); }}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[92dvh] max-w-lg flex-col gap-0 rounded-t-3xl border-border bg-popover p-0 pb-[env(safe-area-inset-bottom)]"
      >
        <div aria-hidden className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-muted" />
        <SheetHeader className="p-4 text-left">
          <SheetTitle className="font-display text-2xl font-bold uppercase tracking-wide">Gol / Video / Foto Paylaş</SheetTitle>
          <SheetDescription>YouTube / Instagram bağlantısı, video veya fotoğraf.</SheetDescription>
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
                ["file", "Dosya yükle", Upload],
              ] as const
            ).map(([m, label, Icon]) => (
              <Button
                key={m}
                type="button"
                variant="ghost"
                disabled={save.isPending}
                onClick={() => setMode(m)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition-colors",
                  mode === m ? "bg-background text-foreground shadow" : "text-muted-foreground",
                )}
              >
                <Icon className="size-4" /> {label}
              </Button>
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
                accept="image/jpeg,image/png,image/webp,video/*,.jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <Button
                type="button"
                variant="ghost"
                disabled={save.isPending}
                onClick={() => fileRef.current?.click()}
                className="flex h-auto w-full flex-col items-center gap-1 whitespace-normal rounded-2xl border-2 border-dashed border-border p-5 text-sm text-muted-foreground hover:border-primary hover:text-primary"
              >
                <Upload className="size-6" />
                {file ? (
                  <span className="max-w-full break-all font-semibold text-foreground">{file.name}</span>
                ) : (
                  `Video veya fotoğraf seç (en fazla ${MAX_MB} MB)`
                )}
              </Button>
              {progress !== null && (
                <div className="mt-3">
                  <div role="progressbar" aria-label="Dosya yükleniyor" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-lime-gradient transition-all" style={{ width: `${progress}%` }} />
                  </div>
                  <p className="mt-1 text-center text-xs font-bold tabular text-muted-foreground">Yükleniyor… %{progress}</p>
                </div>
              )}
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
          <Button variant="hero" size="xl" className="w-full" disabled={!valid || save.isPending || progress !== null} onClick={() => save.mutate()}>
            {save.isPending && <Loader2 className="animate-spin" />} Paylaş
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
