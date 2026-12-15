import { describe, expect, it } from "vitest";
import { isAuthorizedCron, safeEqual, sha256Hex } from "@/server/security/hash";

describe("seguridad", () => {
  const secret = "a".repeat(32);

  it("el cron solo acepta el secreto exacto", () => {
    expect(isAuthorizedCron(`Bearer ${secret}`, secret)).toBe(true);
    expect(isAuthorizedCron(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isAuthorizedCron(secret, secret)).toBe(false);
    expect(isAuthorizedCron(null, secret)).toBe(false);
  });

  it("sin secreto configurado (o demasiado corto) el cron se deniega siempre", () => {
    expect(isAuthorizedCron("Bearer ", "")).toBe(false);
    expect(isAuthorizedCron("Bearer corto", "corto")).toBe(false);
  });

  it("comparación segura", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("SHA-256 conocido", () => {
    expect(sha256Hex(new TextEncoder().encode("abc"))).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
