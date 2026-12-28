import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ prisma: {} }));

import { AccessError } from "./access";
import { pictureAddress } from "./picture-address";

describe("a picture's address", () => {
  it.each(["https://example.com/a.png", "http://example.com/a.png?size=64"])(
    "keeps %s",
    (address) => {
      expect(pictureAddress(address)).toBe(address);
      expect(pictureAddress(`  ${address}\n`)).toBe(address);
    },
  );

  it.each([[""], ["  "], [null], [undefined], [false]])(
    "takes %j as no picture",
    (value) => expect(pictureAddress(value)).toBeNull(),
  );

  it.each([
    ["file:///a.png"],
    ["ftp://example.com/a.png"],
    ["data:image/png;base64,AAAA"],
    ["javascript:alert(1)"],
    ["example.com/a.png"],
    ["/uploads/a.png"],
    ["https://"],
    [["https://example.com/a.png"]],
    [{ href: "https://example.com/a.png" }],
    [7],
  ])("refuses %j", (value) => {
    expect(() => pictureAddress(value)).toThrow(AccessError);
    expect(() => pictureAddress(value)).toThrow(/http:\/\/ or https:\/\//u);
  });
});
