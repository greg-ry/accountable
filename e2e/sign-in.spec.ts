import { sections } from "../frontend/src/sections.ts";
import { ada, sam } from "./people.ts";
import {
  expect,
  fillSignIn,
  openUserMenu,
  signIn,
  signOut,
  test,
} from "./sign-in.ts";

test("signed out, only the sign-in screen shows and the API refuses", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeHidden();
  expect((await request.get("/api/health")).status()).toBe(401);
});

test("signed out, every address shows only the sign-in screen", async ({
  page,
}) => {
  const lists = sections.map(({ path }) => path).filter((path) => path !== "/");
  const records = lists.map((path) => `${path}/1`);
  for (const path of ["/", ...lists, ...records, "/no-such-page"]) {
    await page.goto(path);
    const heading = page.getByRole("heading");
    await expect(heading, path).toHaveText(["Sign in"]);
    await expect(page.getByRole("banner"), path).toBeHidden();
  }
});

test.describe(() => {
  test.use({ expectedErrors: [/status of 400/] });

  test("a wrong password stays on the sign-in screen", async ({ page }) => {
    await page.goto("/");
    await fillSignIn(page, ada.email, "not-the-one");
    await expect(page.getByRole("alert")).toHaveText(
      "Wrong email or password.",
    );
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});

test("a link opened signed out leads to its page after signing in", async ({
  page,
}) => {
  await page.goto("/no-such-page");
  await fillSignIn(page, ada.email, ada.password);
  await expect(page.getByText("Page not found.")).toBeVisible();
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});

test("a link to a record opened signed out leads to that record", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Contacts" }).click();
  await page.getByRole("link", { name: "Priya Nair" }).click();
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  const link = page.url();
  await openUserMenu(page);
  await signOut(page);

  await page.goto(link);
  await fillSignIn(page, ada.email, ada.password);
  await expect(
    page.getByRole("heading", { level: 1, name: "Priya Nair" }),
  ).toBeVisible();
  await expect(page).toHaveURL(link);
});

for (const person of [ada, sam]) {
  test(`${person.email} signs in and stays signed in after a reload`, async ({
    page,
  }) => {
    await signIn(page, person);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Open pipeline" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeHidden();
  });
}
