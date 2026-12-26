import { expect, signIn, test } from "./sign-in.ts";

test("the page reaches the backend", async ({ page }) => {
  await signIn(page);
  await expect(page.getByText("Backend: ok")).toBeVisible();
});
