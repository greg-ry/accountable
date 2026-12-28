/** Where the keyboard goes when what had it is gone. On a table's page, the search box. */
export function focusFirstControl() {
  document
    .querySelector<HTMLElement>("main :is(input, button, a[href])")
    ?.focus();
}
