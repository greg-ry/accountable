import { ada, sam } from "./people.ts";
import { expect, fillSignIn, signIn, test } from "./sign-in.ts";

test("signed out, only the sign-in screen shows and the API refuses", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("banner")).toBeHidden();
  expect((await request.get("/api/health")).status()).toBe(401);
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
