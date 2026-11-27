import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { adminUpdateSignup } from "@/lib/admin.functions";
import { normalizeName, type Signup } from "@/lib/lineup";
import { initials } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const MAX_MB = 5;

export function SignupProfileEditor({ signup, pin, onSaved, onError, onClose }: {
  signup: Signup;
  pin: string;
  onSaved: () => void;
  onError: (error: unknown) => void;
  onClose: () => void;
}) {
  const update = useServerFn(adminUpdateSignup);
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(signup.player_name);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(signup.player_name);
    setFile(null);
    setPreview(null);
  }, [signup.id, signup.player_name]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const chooseFile = (selected: File | null) => {
    if (!selected) return;
    if (!/\.(jpe?g|png|webp)$/i.test(selected.name) && !["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
      toast.error("JPG, PNG veya WebP fotoğraf seç");
      return;
    }
    if (selected.size > MAX_MB * 1024 * 1024) {
      toast.error(`Fotoğraf en fazla ${MAX_MB} MB olabilir`);
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const save = async () => {
    const clean = normalizeName(name);
    if (clean.length < 2) return;
    setBusy(true);
    try {
      let avatarPath: string | null = null;
      if (file) {
        const extension = (file.name.split(".").pop() || "jpg").toLowerCase().replace("jpeg", "jpg");
        avatarPath = `avatars/${signup.id}-${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("media").upload(avatarPath, file, {
          contentType: file.type || `image/${extension === "jpg" ? "jpeg" : extension}`,
        });
        if (error) throw new Error(error.message);
      }
      const input = avatarPath
        ? { pin, signupId: signup.id, name: clean, avatarPath }
        : { pin, signupId: signup.id, name: clean };
      await update({ data: input });
      toast.success("Kişi güncellendi");
      onSaved();
      onClose();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  const image = preview ?? signup.avatar_url;
  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-w-sm rounded-3xl">
        <DialogHeader>
          <DialogTitle>Kişiyi düzenle</DialogTitle>
          <DialogDescription>Adı veya profil fotoğrafını değiştir.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3">
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} aria-label="Profil fotoğrafı seç" className="group relative grid size-24 place-items-center overflow-hidden rounded-full bg-secondary font-display text-2xl font-bold">
            {image ? <img src={image} alt="Profil önizlemesi" className="size-full object-cover" /> : initials(signup.player_name)}
            <span className="absolute inset-x-0 bottom-0 grid h-8 place-items-center bg-background/80 text-primary"><Camera className="size-4" /></span>
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} />
          <p className="text-xs text-muted-foreground">JPG, PNG veya WebP · en fazla {MAX_MB} MB</p>
        </div>
        <label className="space-y-1.5 text-sm font-semibold">Ad Soyad
          <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} className="h-11 rounded-2xl" />
        </label>
        <DialogFooter>
          <Button variant="hero" className="w-full" disabled={busy || normalizeName(name).length < 2} onClick={save}>
            {busy ? <Loader2 className="animate-spin" /> : <Save />} Kaydet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
