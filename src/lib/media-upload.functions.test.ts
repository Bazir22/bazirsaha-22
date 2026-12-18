import { beforeEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ insert: vi.fn(), signed: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate: (value: unknown) => unknown = value => value;
    const builder = {
      inputValidator(fn: (value: unknown) => unknown) { validate = fn; return builder; },
      handler(fn: (input: { data: unknown }) => unknown) { return async ({ data }: { data: unknown }) => fn({ data: validate(data) }); },
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ insert: mock.insert }),
    storage: { from: () => ({ createSignedUploadUrl: mock.signed }) },
  },
}));

import { prepareMediaUpload } from "./media-upload.functions";

beforeEach(() => {
  mock.insert.mockReset().mockResolvedValue({ error: null });
  mock.signed.mockReset().mockResolvedValue({ data: { token: "signed-upload-token" }, error: null });
});

describe("device-bound media upload preparation", () => {
  it("stores only the device hash and returns a signed upload capability", async () => {
    const result = await prepareMediaUpload({ data: { token: "private-device-token", kind: "photo", extension: "png", contentType: "image/png", fileSize: 1024 } });
    const stored = mock.insert.mock.calls[0]?.[0] as { owner_hash: string; storage_path: string; kind: string };
    expect(stored.kind).toBe("photo");
    expect(stored.owner_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.owner_hash).not.toContain("private-device-token");
    expect(stored.storage_path).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(result).toEqual({ path: stored.storage_path, token: "signed-upload-token" });
  });

  it("rejects a mismatched file type before creating storage access", async () => {
    await expect(prepareMediaUpload({ data: { token: "private-device-token", kind: "video", extension: "png", contentType: "video/mp4", fileSize: 1024 } })).rejects.toThrow("eşleşmiyor");
    expect(mock.insert).not.toHaveBeenCalled();
    expect(mock.signed).not.toHaveBeenCalled();
  });
});
