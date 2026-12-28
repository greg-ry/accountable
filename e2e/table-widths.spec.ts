import type { Page } from "@playwright/test";
import { expect, signIn, test } from "./sign-in.ts";

const long = (start: string) => `${start} ${"a".repeat(180)}`;

/** Shows a list of the sample records as changed, without what other tests add. */
async function showOnly(
  page: Page,
  section: string,
  change: (records: Record<string, unknown>[]) => object[],
) {
  await page.route(`**/api/${section}`, async (route) => {
    const response = await route.fetch();
    const records: Record<string, unknown>[] = await response.json();
    const samples = records.filter(
      ({ added_by }) => added_by === "Sample data",
    );
    await route.fulfill({ response, json: change(samples) });
  });
}

/** The cells of the table whose text is on more than one line. */
const wrapped = (page: Page) =>
  page.locator("tbody .cell").evaluateAll((cells) =>
    cells
      .filter((cell) => {
        const text = document.createRange();
        text.selectNodeContents(cell);
        return text.getBoundingClientRect().height > 30;
      })
      .map((cell) => cell.textContent),
  );

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

for (const label of ["Organizations", "Contacts", "Deals"]) {
  const section = label.toLowerCase();

  // At 1440 the table is nearly full.
  for (const width of [1440, 1920])
    test(`ordinary ${section} are on one line each at ${width} pixels`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await showOnly(page, section, (samples) => samples);
      await signIn(page);
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("table")).toBeVisible();
      expect(await wrapped(page)).toEqual([]);
    });

  for (const width of [1280, 1920])
    test(`very long ${section} among ordinary ones fit at ${width} pixels`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await showOnly(page, section, ([first, ...others]) => [
        {
          ...first,
          name: long("Wide name"),
          website: `https://${"b".repeat(180)}.com`,
          industry: long("Wide industry"),
          email: `${"c".repeat(180)}@example.com`,
          job_title: long("Wide job"),
          organization: { id: 1, name: long("Wide organization") },
          added_by: long("Wide person"),
          ...(section === "deals" && { value: 1_000_000_000 }),
        },
        ...others,
      ]);
      await signIn(page);
      await page.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("table")).toBeVisible();
      expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
      const table = (await page.getByRole("table").boundingBox())!;
      const panel = (await page.locator(".panel").boundingBox())!;
      expect(table.x + table.width).toBeLessThan(panel.x + panel.width);
    });
}

test("in a full table of contacts the organization and job title wrap, not the name or email", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await showOnly(page, "contacts", (samples) => samples);
  await signIn(page);
  await page.getByRole("link", { name: "Contacts", exact: true }).click();
  await expect(page.getByRole("table")).toBeVisible();
  const names = await page.locator("tbody").getByRole("link").allTextContents();
  expect(names).toContain("Grace Pemberton");
  const texts = await wrapped(page);
  expect(texts).toContain("Pellwood Property Management");
  expect(
    texts.filter((text) => text!.includes("@") || names.includes(text!)),
  ).toEqual([]);
});
