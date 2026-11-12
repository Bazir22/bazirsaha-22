import { describe, expect, it } from "vitest";
import { isServiceWorkerBlocked } from "./pwa";

const ok = (host: string, search = "") => isServiceWorkerBlocked(host, search, false, true);

describe("service worker registration guard", () => {
  it("registers on the published site", () => {
    expect(ok("bazirsaha-22.lovable.app")).toBe(false);
  });
  it("never registers on the editor preview", () => {
    expect(ok("id-preview--298c17d5-5571-4e4d-bbcd-8ebd450b380e.lovable.app")).toBe(true);
    expect(ok("preview--bazirsaha-22.lovable.app")).toBe(true);
  });
  it("never registers on lovableproject hosts", () => {
    expect(ok("298c17d5-5571-4e4d-bbcd-8ebd450b380e.lovableproject.com")).toBe(true);
  });
  it("never registers inside an iframe or in dev", () => {
    expect(isServiceWorkerBlocked("bazirsaha-22.lovable.app", "", true, true)).toBe(true);
    expect(isServiceWorkerBlocked("bazirsaha-22.lovable.app", "", false, false)).toBe(true);
  });
  it("?sw=off turns it off", () => {
    expect(ok("bazirsaha-22.lovable.app", "?sw=off")).toBe(true);
  });
});
