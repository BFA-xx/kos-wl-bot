import { expect, test } from "@playwright/test";
import { keepStickyShellFromCoveringWorkspace } from "./shell";

const orgSlug = process.env.KOS_E2E_ORG_SLUG || "kos";

test.describe("authenticated community experience", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      // A fixed theme: Live changes with the time of day and the team's logo.
      window.localStorage.setItem("kos-theme", "blackout");
    });
  });

  test("separates joined communities from the full directory", async ({
    page,
  }) => {
    await page.goto("/me/communities?view=mine", { waitUntil: "networkidle" });

    await expect(page).toHaveURL(/\/me\/communities\?view=mine$/u);
    await expect(
      page.getByRole("heading", { name: "Communities" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Your communities/u }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByText("Reconnect Discord to load your communities"),
    ).toHaveCount(0);
    await expect(page.getByTestId("community-card").first()).toBeVisible();
    await expect(
      page.getByText("Joined", { exact: true }).first(),
    ).toBeVisible();

    await keepStickyShellFromCoveringWorkspace(page);

    await expect(page.getByTestId("communities-directory")).toHaveScreenshot(
      "communities-mine.png",
    );

    await page.getByRole("link", { name: /Discover all/u }).click();
    await expect(page).toHaveURL(/\/me\/communities\?view=all$/u);
    await expect(
      page.getByRole("link", { name: /Discover all/u }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page.getByTestId("community-card").first()).toBeVisible();

    // Otherwise the pointer rests on a card and lifts it.
    await page.mouse.move(0, 0);
    await expect(page.getByTestId("communities-directory")).toHaveScreenshot(
      "communities-all.png",
    );
  });

  test("keeps community X branding accessible and responsive", async ({
    page,
  }) => {
    await page.goto(`/${orgSlug}/settings`, { waitUntil: "networkidle" });

    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByTestId("branding-form")).toBeVisible();
    await expect(page.getByLabel("Community X profile")).toBeVisible();
    await keepStickyShellFromCoveringWorkspace(page);

    await expect(page.getByTestId("branding-form")).toHaveScreenshot(
      "community-branding.png",
    );
  });
});
