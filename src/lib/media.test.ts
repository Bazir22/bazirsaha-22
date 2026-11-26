import { describe, expect, it } from "vitest";
import { detectKind, isImageFile } from "./media";

describe("mixed media", () => {
  it.each(["jpg", "png", "webp"])("recognizes %s photos", (extension) => {
    expect(detectKind(`https://example.test/photo.${extension}?signed=1`)).toBe("photo");
    expect(isImageFile(new File(["photo"], `photo.${extension}`))).toBe(true);
  });
  it("preserves uploaded video handling", () => {
    expect(detectKind("https://example.test/goal.mp4")).toBe("video");
    expect(isImageFile(new File(["video"], "goal.mp4", { type: "video/mp4" }))).toBe(false);
  });
  it("preserves YouTube and Instagram links", () => {
    expect(detectKind("https://www.youtube.com/watch?v=abcdefghijk")).toBe("youtube");
    expect(detectKind("https://www.instagram.com/reel/abcdefghijk/")).toBe("instagram");
  });
});
