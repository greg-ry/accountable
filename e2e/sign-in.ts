import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { ada } from "./people.ts";

export { expect };

// Every test fails if the page tries to reach beyond this computer.
export const test = base.extend<{ localOnly: void }>({
  localOnly: [
    async ({ context }, provide) => {
      const outside: string[] = [];
      await context.route(
        (url) => url.hostname !== "localhost",
        (route) => {
          outside.push(route.request().url());
          return route.abort();
        },
      );
      await provide();
      expect(outside).toEqual([]);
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
  await page.getByText("Backend: ok").waitFor();
}
