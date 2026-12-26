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

test("signing in and using the menu logs no console errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await signIn(page);
  await openUserMenu(page);
  await chooseTheme(page, "Dark");
  await signOut(page);
  expect(errors).toEqual([]);
});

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
  await page.getByText("Connected").waitFor();
  const button = page.getByRole("button", { name: /^User menu for/ });
  const signOutButton = page.getByRole("button", { name: "Sign out" });

  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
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
  // Something after the menu to land on, as the home page has nothing yet.
  await page.evaluate(() => {
    const next = document.createElement("button");
    next.textContent = "Next";
    document.querySelector("main")!.append(next);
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

test("a 401 from the API returns to the sign-in screen", async ({ page }) => {
  await signIn(page);
  await page.route("**/api/health", (route) => route.fulfill({ status: 401 }));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveText(
    "Your sign-in was not accepted. Sign in again.",
  );
});
