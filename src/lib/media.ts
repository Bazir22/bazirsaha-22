import type { MediaKind } from "@/lib/matches.functions";

export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (host === "youtube.com" || host === "music.youtube.com") {
      if (u.searchParams.get("v")) return u.searchParams.get("v");
      const m = u.pathname.match(/^\/(shorts|embed|live)\/([\w-]{6,})/);
      if (m) return m[2]!;
    }
  } catch {
    /* not a URL */
  }
  return null;
}

export function instagramEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.replace(/^www\./, "").endsWith("instagram.com")) return null;
    const m = u.pathname.match(/^\/(p|reel|reels|tv)\/([\w-]+)/);
    if (!m) return null;
    const kind = m[1] === "reels" ? "reel" : m[1];
    return `https://www.instagram.com/${kind}/${m[2]}/embed`;
  } catch {
    return null;
  }
}

export function detectKind(url: string): MediaKind {
  if (youtubeId(url)) return "youtube";
  if (instagramEmbed(url)) return "instagram";
  if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) return "video";
  if (/\.(jpe?g|png|webp|gif|avif|heic)(\?|$)/i.test(url)) return "photo";
  return "link";
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(file.name);
}
