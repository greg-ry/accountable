import { expect, signIn, test } from "./sign-in.ts";

// Playwright hides them otherwise.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

test("the scrollbar of the search results stays inside their rounded corners", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await signIn(page);
  await page.getByRole("searchbox", { name: "Search" }).fill("ar");
  // Without a mouse, macOS gives scrollbars no width.
  await page.addStyleTag({ content: "::-webkit-scrollbar { width: 15px; }" });
  const list = page.locator(".search-results");
  await expect(list.getByRole("link").first()).toBeVisible();
  const { scrollbar, corners } = await list.evaluate((part: HTMLElement) => {
    const { top, right, bottom } = part.getBoundingClientRect();
    const isList = (x: number, y: number) =>
      part.contains(document.elementFromPoint(x, y));
    return {
      scrollbar: part.offsetWidth - part.clientWidth,
      corners: [
        isList(right - 2, top + 2),
        isList(right - 2, bottom - 2),
        // Lower down the edge, to be sure of where the list is.
        isList(right - 2, top + 100),
      ],
    };
  });
  expect(scrollbar).toBeGreaterThan(0);
  expect(corners).toEqual([false, false, true]);
});
