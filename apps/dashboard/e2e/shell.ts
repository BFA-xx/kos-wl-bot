import { expect, type Page } from "@playwright/test";

/** Takes the pinned top bar away, or it is drawn across the middle of a picture. */
export async function keepStickyShellFromCoveringWorkspace(page: Page) {
  await page.addStyleTag({
    content: "header.sticky { display: none !important; }",
  });
  await expect(page.locator("header.sticky")).toBeHidden();
}
