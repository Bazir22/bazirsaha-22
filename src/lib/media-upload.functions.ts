import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const input = z.object({
  token: z.string().min(16).max(128),
  kind: z.enum(["photo", "video"]),
  extension: z.string().toLowerCase().regex(/^[a-z0-9]{2,5}$/),
  contentType: z.string().max(100),
  fileSize: z.number().int().positive().max(MAX_FILE_BYTES),
});

const allowed = {
  photo: { extensions: ["jpg", "jpeg", "png", "webp"], mime: ["image/jpeg", "image/png", "image/webp"] },
  video: { extensions: ["mp4", "webm", "mov", "m4v"], mime: ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"] },
} as const;

async function deviceHash(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

/** Signed upload capability bound to the device that will publish the media row. */
export const prepareMediaUpload = createServerFn({ method: "POST" })
  .inputValidator((value: z.infer<typeof input>) => input.parse(value))
  .handler(async ({ data }) => {
    const rules = allowed[data.kind];
    if (!rules.extensions.includes(data.extension as never) || !rules.mime.includes(data.contentType as never)) {
      throw new Error("Dosya türü ve uzantısı eşleşmiyor.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${crypto.randomUUID()}.${data.extension}`;
    const inserted = await supabaseAdmin.from("media_uploads").insert({
      storage_path: path,
      owner_hash: await deviceHash(data.token),
      kind: data.kind,
    });
    if (inserted.error) throw new Error("Yükleme hazırlanamadı.");
    const upload = await supabaseAdmin.storage.from("media").createSignedUploadUrl(path);
    if (upload.error) {
      await supabaseAdmin.from("media_uploads").delete().eq("storage_path", path);
      throw new Error("Yükleme hazırlanamadı.");
    }
    return { path, token: upload.data.token };
  });
