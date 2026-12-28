import { ada, sam } from "./people.ts";
import {
  chooseTheme,
  expect,
  openUserMenu,
  signIn,
  signOut,
  test,
} from "./sign-in.ts";
import { expectPage } from "./theme.ts";

for (const [person, name, initials] of [
  [ada, "Ada Example", "AE"],
  [sam, "sam@example.com", "S"],
] as const) {
  test(`the menu shows ${initials} for ${name}`, async ({ page }) => {
    await signIn(page, person);
    await expect(
      page.getByRole("button", { name: `User menu for ${name}` }),
    ).toHaveText(initials);
  });
}

test("system follows the device, live and after a reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await signIn(page);
  await openUserMenu(page);
  await chooseTheme(page, "System");
  await expectPage(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectPage(page, "dark");

  await page.reload();
  await expectPage(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectPage(page, "light");

  await openUserMenu(page);
  await expect(page.getByRole("radio", { name: "System" })).toBeChecked();
  await signOut(page);
  await page.emulateMedia({ colorScheme: "dark" });
  await expectPage(page, "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expectPage(page, "light");
});

test("the menu works by keyboard alone", async ({ page }) => {
  await signIn(page);
  await page.reload();
  const button = page.getByRole("button", { name: /^User menu for/ });
  await button.waitFor();
  const signOutButton = page.getByRole("button", { name: "Sign out" });

  // The links in the top bar come first.
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(button).toBeFocused({ timeout: 100 });
  }).toPass();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expectPage(page, "dark");

  await page.keyboard.press("Escape");
  await expect(signOutButton).toBeHidden();
  await expect(button).toBeFocused();

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(signOutButton).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("tabbing out of the menu closes it", async ({ page }) => {
  await signIn(page);
  await openUserMenu(page);
  const signOutButton = page.getByRole("button", { name: "Sign out" });
  // A place to land that doesn't depend on the page.
  await page.evaluate(() => {
    const next = document.createElement("button");
    next.textContent = "Next";
    document.querySelector("main")!.prepend(next);
  });

  await signOutButton.focus();
  await page.keyboard.press("Tab");
  await expect(signOutButton).toBeHidden();
  await expect(page.getByRole("button", { name: "Next" })).toBeFocused();
});

test("signing out stays signed out after a reload", async ({ page }) => {
  await signIn(page);
  await openUserMenu(page);
  await signOut(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test.describe(() => {
  test.use({ expectedErrors: [/net::ERR_FAILED/] });

  test("signing out works when Supabase can't be reached", async ({ page }) => {
    await signIn(page);
    let blocked = 0;
    await page.route("**/auth/v1/logout*", (route) => {
      blocked += 1;
      return route.abort();
    });
    await openUserMenu(page);
    await signOut(page);
    expect(blocked).toBeGreaterThan(0);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });
});

test.describe(() => {
  test.use({ expectedErrors: [/status of 401/] });

  test("a 401 from the API returns to the sign-in screen", async ({ page }) => {
    await signIn(page);
    await page.route("**/api/**", (route) => route.fulfill({ status: 401 }));
    await page.reload();
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveText(
      "Your sign-in was not accepted. Sign in again.",
    );
  });
});
