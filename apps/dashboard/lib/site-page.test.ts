import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as discordCallback } from "../app/api/auth/discord/callback/route";
import { POST as logout } from "../app/api/auth/logout/route";
import { middleware } from "../middleware";
import { sitePage } from "./site-page";

/** How a request looks to the app on the server. */
const arrives = (path: string, method = "GET") =>
  new NextRequest(`http://localhost:3001${path}`, {
    method,
    headers: { host: "mazli.xyz" },
  });

describe("sending people to another page", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("uses the site's own address, never the server's inside one", async () => {
    vi.stubEnv("DASHBOARD_URL", "https://mazli.xyz");
    vi.stubEnv("DASHBOARD_SESSION_TOKEN", "site-page-test");
    const answers = {
      "https://mazli.xyz/login?next=%2Fme%3Fraffle%3D1": middleware(
        arrives("/me?raffle=1"),
      ),
      "https://mazli.xyz/login": logout(arrives("/api/auth/logout", "POST")),
      "https://mazli.xyz/login?error=invalid_state": discordCallback(
        arrives("/api/auth/discord/callback"),
      ),
    };
    for (const [address, answer] of Object.entries(answers))
      expect((await answer).headers.get("location")).toBe(address);
  });

  it("falls back to the request where no address is set", () => {
    vi.stubEnv("DASHBOARD_URL", "");
    expect(sitePage("/login", arrives("/me")).href).toBe(
      "http://localhost:3001/login",
    );
  });
});
