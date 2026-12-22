import { describe, expect, it } from "vitest";
import { slugify, typedSlug } from "./slug";

describe("slugify", () => {
  it("keeps letters, numbers and single dashes", () => {
    expect(slugify("  Neon  Tide! ")).toBe("neon-tide");
    expect(slugify("--PRX//2026--")).toBe("prx-2026");
  });
  it("is empty when nothing usable is left", () => {
    expect(slugify("🌊🌊")).toBe("");
  });
  it("never ends on a dash after being cut short", () => {
    expect(slugify(`${"a".repeat(31)} b`)).toBe("a".repeat(31));
  });
});

describe("typedSlug", () => {
  it("lets a dash stay while the next word is typed", () => {
    expect(typedSlug("neon-")).toBe("neon-");
    expect(typedSlug("neon-t")).toBe("neon-t");
  });
});
