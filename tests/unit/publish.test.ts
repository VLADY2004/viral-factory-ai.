import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { MockPublisher } from "@/server/adapters/social/mock";
import { getPublisher } from "@/server/adapters/social";
import { AdapterNotConfiguredError, type SocialPublisher } from "@/server/adapters/social/types";
import { publishTarget, type PublishDeps, type StartResult } from "@/server/jobs/publish";

const FILE = new TextEncoder().encode("vídeo aprobado");
const SHA = createHash("sha256").update(FILE).digest("hex");

const okStart: StartResult = {
  ok: true,
  publication_id: "pub-1",
  idempotency_key: "pub:approval-1",
  platform: "youtube",
  account_status: "mock",
  storage_path: "u/item/file.mp4",
  sha256: SHA,
  mime_type: "video/mp4",
  title: "Título",
  caption: "Caption",
  tags: ["a"],
  privacy: "private",
  scheduled_at: null,
};

function deps(overrides: Partial<PublishDeps> = {}) {
  const d: PublishDeps = {
    startPublication: vi.fn(async () => okStart),
    completePublication: vi.fn(async () => {}),
    failPublication: vi.fn(async () => {}),
    downloadFile: vi.fn(async () => FILE),
    getPublisher: vi.fn(() => new MockPublisher("youtube")),
    ...overrides,
  };
  return d;
}

describe("publicación", () => {
  it("publica cuando la BD lo autoriza y el hash coincide", async () => {
    const d = deps();
    const r = await publishTarget(d, "target-1", "test");
    expect(r.status).toBe("published");
    expect(d.completePublication).toHaveBeenCalledOnce();
    expect(d.failPublication).not.toHaveBeenCalled();
  });

  it("no toca la red social si la BD rechaza (sin aprobación, caducada, duplicada…)", async () => {
    const d = deps({ startPublication: vi.fn(async () => ({ ok: false, reason: "no_valid_approval" }) as StartResult) });
    const r = await publishTarget(d, "target-1", "test");
    expect(r).toEqual({ status: "rejected", reason: "no_valid_approval" });
    expect(d.downloadFile).not.toHaveBeenCalled();
    expect(d.getPublisher).not.toHaveBeenCalled();
  });

  it("bloquea la publicación si el archivo almacenado no es el aprobado", async () => {
    const d = deps({ downloadFile: vi.fn(async () => new TextEncoder().encode("archivo sustituido")) });
    const r = await publishTarget(d, "target-1", "test");
    expect(r.status).toBe("failed");
    expect(d.getPublisher).not.toHaveBeenCalled();
    expect(d.failPublication).toHaveBeenCalledWith("pub-1", expect.stringContaining("hash"));
  });

  it("marca como fallida si no se puede leer el archivo", async () => {
    const d = deps({ downloadFile: vi.fn(async () => Promise.reject(new Error("404"))) });
    const r = await publishTarget(d, "target-1", "test");
    expect(r.status).toBe("failed");
    expect(d.completePublication).not.toHaveBeenCalled();
  });

  it("marca como fallida si el adaptador está pendiente de configuración", async () => {
    const pending: SocialPublisher = {
      id: "x",
      platform: "youtube",
      isPaid: false,
      readiness: () => ({ ready: false, missing: ["CLAVE"] }),
      publish: async () => {
        throw new AdapterNotConfiguredError("x", ["CLAVE"]);
      },
    };
    const d = deps({ getPublisher: vi.fn(() => pending) });
    const r = await publishTarget(d, "target-1", "test");
    expect(r.status).toBe("failed");
    expect(d.failPublication).toHaveBeenCalledWith("pub-1", expect.stringContaining("pendiente de configuración"));
  });
});

describe("adaptadores", () => {
  it("el publicador simulado es idempotente", async () => {
    const p = new MockPublisher("youtube");
    const input = { ...okStart, idempotencyKey: "k1", scheduledAt: null, mimeType: "video/mp4", file: FILE };
    const a = await p.publish(input);
    const b = await p.publish(input);
    expect(a.externalId).toBe(b.externalId);
  });

  it("las cuentas simuladas usan siempre el publicador simulado", () => {
    expect(getPublisher("youtube", "mock")).toBeInstanceOf(MockPublisher);
  });

  it("YouTube real aún no está implementado y lo dice", async () => {
    const yt = getPublisher("youtube", "connected");
    expect(yt.readiness().ready).toBe(false);
    await expect(
      yt.publish({ ...okStart, idempotencyKey: "k", scheduledAt: null, mimeType: "video/mp4", file: FILE }),
    ).rejects.toBeInstanceOf(AdapterNotConfiguredError);
  });

  it("Instagram y TikTok no tienen adaptador real todavía", () => {
    expect(() => getPublisher("tiktok", "connected")).toThrow(AdapterNotConfiguredError);
  });
});
