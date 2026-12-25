import { expect, test } from "@playwright/test";

test("the brand font and the favicon are served by the app itself", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByText("Backend: ok").waitFor();
  const fontLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(
      (font) =>
        font.family.includes("Instrument Sans") && font.status === "loaded",
    );
  });
  expect(fontLoaded).toBe(true);
  const icon = await page.request.get("/favicon.svg");
  expect(icon.headers()["content-type"]).toContain("image/svg+xml");
});
