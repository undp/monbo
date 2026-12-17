import { describe, expect, it } from "vitest";
import { randomUuid } from "./randomUuid";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("randomUuid", () => {
  it("returns a version 4 UUID", () => {
    expect(randomUuid()).toMatch(UUID_V4);
  });

  it("returns a version 4 UUID without crypto.randomUUID (insecure contexts)", () => {
    const original = crypto.randomUUID;
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true });
    try {
      for (let i = 0; i < 20; i++) expect(randomUuid()).toMatch(UUID_V4);
    } finally {
      Object.defineProperty(crypto, "randomUUID", { value: original, configurable: true });
    }
  });

  it("returns a different value each call", () => {
    expect(randomUuid()).not.toBe(randomUuid());
  });
});
