import { describe, expect, it } from "vitest";
import { addressAfterMove } from "./old-address";

const NEW = "https://mazli.xyz";
const open = (path: string, current = NEW, method = "GET") =>
  addressAfterMove(
    {
      method,
      host: "raffle.koslabs.app",
      url: `https://raffle.koslabs.app${path}`,
    },
    current,
  );

describe("opening the site at its old address", () => {
  it("goes to the same page on the new one", () => {
    expect(open("/r/kos-x-low-orbit-12?ref=x")).toBe(
      "https://mazli.xyz/r/kos-x-low-orbit-12?ref=x",
    );
    expect(open("/")).toBe("https://mazli.xyz/");
  });

  it("starts sign-ins on the address they come back to", () => {
    expect(open("/api/auth/discord/login?next=%2Fme")).toBe(
      "https://mazli.xyz/api/auth/discord/login?next=%2Fme",
    );
    expect(open("/api/connect/x/telegram/start?t=abc")).toBe(
      "https://mazli.xyz/api/connect/x/telegram/start?t=abc",
    );
  });

  it("leaves bots, webhooks and banner pictures alone", () => {
    expect(open("/api/integrations/telegram/webhook", NEW, "POST")).toBeNull();
    expect(open("/api/internal/winner-sheet")).toBeNull();
    expect(open("/api/kos/integrations/discord-members")).toBeNull();
    expect(open("/r/12/banner?v=3")).toBeNull();
    expect(open("/r/12/preview?v=3")).toBeNull();
  });

  it("does nothing until the site has moved", () => {
    expect(open("/", "")).toBeNull();
    expect(open("/", "https://raffle.koslabs.app")).toBeNull();
    expect(open("/", "not an address")).toBeNull();
  });

  it("never moves anyone off the new address", () => {
    expect(
      addressAfterMove(
        { method: "GET", host: "mazli.xyz", url: "https://mazli.xyz/me" },
        NEW,
      ),
    ).toBeNull();
  });
});
