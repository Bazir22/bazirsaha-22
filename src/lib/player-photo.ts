export const PLAYER_PHOTO_SIZE = 400;
export const PLAYER_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export function squareCrop(width: number, height: number) {
  if (width <= 0 || height <= 0) throw new Error("Fotoğraf okunamadı");
  const side = Math.min(width, height);
  return { x: (width - side) / 2, y: (height - side) / 2, side };
}

export async function preparePlayerPhoto(file: File): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("JPG, PNG veya WebP fotoğraf seç");
  if (file.size > PLAYER_PHOTO_MAX_BYTES) throw new Error("Fotoğraf en fazla 5 MB olabilir");
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const crop = squareCrop(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = PLAYER_PHOTO_SIZE;
    canvas.height = PLAYER_PHOTO_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Fotoğraf işlenemedi");
    ctx.drawImage(image, crop.x, crop.y, crop.side, crop.side, 0, 0, PLAYER_PHOTO_SIZE, PLAYER_PHOTO_SIZE);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("Fotoğraf işlenemedi")), "image/jpeg", 0.88));
  } finally { image.close(); }
}

/** Verify actual JPEG dimensions, not browser-supplied MIME or file names. */
export function isPlayerPhoto(bytes: Uint8Array) {
  if (bytes.length > PLAYER_PHOTO_MAX_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 2; offset + 4 < bytes.length;) {
    if (bytes[offset] !== 0xff) return false;
    const marker = bytes[offset + 1];
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) return false;
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      return length >= 8 && view.getUint16(offset + 5) === 400 && view.getUint16(offset + 7) === 400;
    }
    if (marker === 0xda || marker === 0xd9) return false;
    offset += length + 2;
  }
  return false;
}