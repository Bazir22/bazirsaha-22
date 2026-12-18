export interface WrappedCardData {
  year: number;
  name: string;
  avatarUrl?: string | null | undefined;
  matches: number;
  goals: number;
  average: number | null;
  badges: number;
  badgesTotal: number;
  tierLabel: string | null;
  tierColor: string;
  teammate: string | null;
  record: string | null;
}

const W = 1080;
const H = 1920;

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, start: number, weight = "800") {
  let size = start;
  do {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    size -= 4;
  } while (ctx.measureText(text).width > maxWidth && size > 28);
}

function stat(ctx: CanvasRenderingContext2D, x: number, y: number, value: string, label: string) {
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = '900 130px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(value, x, y);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = '600 38px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(label, x, y + 56);
}

/** Draws the shareable Wrapped card with the Canvas API (no extra libraries). */
export async function renderWrappedImage(d: WrappedCardData, withAvatar = true): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Görsel oluşturulamadı.");

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#052e1b");
  bg.addColorStop(0.55, "#0f5132");
  bg.addColorStop(1, "#1e3a8a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 520, 40, W / 2, 520, 620);
  glow.addColorStop(0, "rgba(250,204,21,0.35)");
  glow.addColorStop(1, "rgba(250,204,21,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#facc15";
  ctx.font = '800 44px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText("BAZIRSAHA", W / 2, 150);
  ctx.fillStyle = "#ffffff";
  ctx.font = '900 120px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(`WRAPPED ${d.year}`, W / 2, 280);

  // Avatar
  const cx = W / 2, cy = 520, r = 190;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
  ctx.fillStyle = d.tierLabel ? d.tierColor : "rgba(255,255,255,0.25)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const img = withAvatar && d.avatarUrl ? await loadImage(d.avatarUrl) : null;
  if (img) {
    const s = Math.max((r * 2) / img.width, (r * 2) / img.height);
    ctx.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s);
  } else {
    ctx.fillStyle = "#14532d";
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = "#ffffff";
    ctx.font = '900 190px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(d.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toLocaleUpperCase("tr-TR") ?? "").join(""), cx, cy + 66);
  }
  ctx.restore();

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  fitText(ctx, d.name, W - 160, 120);
  ctx.fillText(d.name, W / 2, 830);

  if (d.tierLabel) {
    ctx.fillStyle = d.tierColor;
    ctx.font = '800 48px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(d.tierLabel.toLocaleUpperCase("tr-TR"), W / 2, 905);
  }

  stat(ctx, 270, 1130, String(d.matches), "MAÇ");
  stat(ctx, 810, 1130, String(d.goals), "GOL");
  stat(ctx, 270, 1400, d.average == null ? "—" : d.average.toFixed(1), "PUAN");
  stat(ctx, 810, 1400, `${d.badges}/${d.badgesTotal}`, "ROZET");

  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.font = '600 44px system-ui, -apple-system, "Segoe UI", sans-serif';
  let y = 1580;
  if (d.record) { ctx.fillText(d.record, W / 2, y); y += 70; }
  if (d.teammate) { fitText(ctx, `En çok birlikte oynadığın: ${d.teammate}`, W - 140, 44, "600"); ctx.fillText(`En çok birlikte oynadığın: ${d.teammate}`, W / 2, y); }

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = '600 36px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText("bazirsaha.app", W / 2, H - 90);

  const blob = await new Promise<Blob | null>((resolve) => {
    try { canvas.toBlob(resolve, "image/png"); } catch { resolve(null); }
  });
  // A cross-origin photo can taint the canvas; retry once without it.
  if (!blob) {
    if (withAvatar && d.avatarUrl) return renderWrappedImage(d, false);
    throw new Error("Görsel oluşturulamadı.");
  }
  return blob;
}
