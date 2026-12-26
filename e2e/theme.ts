import type { Page } from "@playwright/test";
import { expect } from "./sign-in.ts";

const pageColors = { light: "rgb(240, 244, 245)", dark: "rgb(4, 35, 46)" };

export async function expectPage(page: Page, mode: keyof typeof pageColors) {
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.body).backgroundColor),
    )
    .toBe(pageColors[mode]);
}
