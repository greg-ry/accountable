import { test as base, expect } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";
import { ada } from "./people.ts";

export { expect };

/**
 * Watches everyone's pages in a context. The function it gives back fails the
 * test if one tried to reach beyond this computer, or logged an error that
 * isn't expected.
 */
export async function watch(
  context: BrowserContext,
  expectedErrors: RegExp[],
): Promise<() => void> {
  const outside: string[] = [];
  const errors: string[] = [];
  await context.route(
    (url) => url.hostname !== "localhost",
    (route) => {
      outside.push(route.request().url());
      return route.abort();
    },
  );
  context.on("weberror", (webError) => errors.push(webError.error().message));
  context.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return () => {
    expect(outside).toEqual([]);
    const unexpected = errors.filter(
      (error) => !expectedErrors.some((expected) => expected.test(error)),
    );
    expect(unexpected).toEqual([]);
  };
}

export const test = base.extend<{ expectedErrors: RegExp[]; watched: void }>({
  // For a test that causes an error on purpose, such as a 401.
  expectedErrors: [[], { option: true }],
  watched: [
    async ({ context, expectedErrors }, provide) => {
      const check = await watch(context, expectedErrors);
      await provide();
      check();
    },
    { auto: true },
  ],
});

export async function fillSignIn(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function signIn(page: Page, person = ada) {
  await page.goto("/");
  await fillSignIn(page, person.email, person.password);
  await userMenuButton(page, person).waitFor();
}

function userMenuButton(page: Page, person = ada) {
  const name = person.displayName ?? person.email;
  return page.getByRole("button", { name: `User menu for ${name}` });
}

export async function openUserMenu(page: Page, person = ada) {
  await userMenuButton(page, person).click();
}

export async function chooseTheme(
  page: Page,
  theme: "Light" | "Dark" | "System",
) {
  await page.getByRole("radio", { name: theme }).check();
}

/** Signs out from the open user menu. */
export async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
}
