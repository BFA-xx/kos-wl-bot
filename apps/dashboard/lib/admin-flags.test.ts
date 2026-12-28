import { afterEach, describe, expect, it, vi } from "vitest";
import { withKnownFlags } from "./admin-flags";

const KEY = "x.follow-checks";

describe("flags a super admin sees", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lists the follow check before anyone has used it, as it works now", () => {
    vi.stubEnv("X_VERIFY_MODE", "off");
    expect(withKnownFlags([])).toMatchObject([{ key: KEY, enabled: false }]);
    vi.stubEnv("X_VERIFY_MODE", "follow_only");
    vi.stubEnv("X_VERIFY_MONTHLY_READ_BUDGET", "100");
    vi.stubEnv("X_CLIENT_ID", "id");
    vi.stubEnv("X_CLIENT_SECRET", "secret");
    expect(withKnownFlags([])).toMatchObject([{ key: KEY, enabled: true }]);
  });

  it("shows the saved choice, once, next to other flags", () => {
    const other = { key: "a.other", enabled: true, description: null };
    const saved = { key: KEY, enabled: false, description: null };
    const flags = withKnownFlags([saved, other]);
    expect(flags).toHaveLength(2);
    expect(flags[0]).toEqual(other);
    expect(flags[1]).toMatchObject({ key: KEY, enabled: false });
    expect(flags[1]!.description).toBeTruthy();
  });
});
