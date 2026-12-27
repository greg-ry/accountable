// jsdom has <dialog>, but not the methods that open and close it. As in a
// browser, opening moves focus to the first control, and closing moves it back.
const openers = new WeakMap<HTMLDialogElement, Element | null>();

HTMLDialogElement.prototype.showModal = function () {
  openers.set(this, document.activeElement);
  this.open = true;
  this.querySelector<HTMLElement>(
    "input, select, textarea, button:not([disabled])",
  )?.focus();
};

HTMLDialogElement.prototype.close = function () {
  if (!this.open) return;
  this.open = false;
  (openers.get(this) as HTMLElement | null)?.focus();
  setTimeout(() => this.dispatchEvent(new Event("close")));
};
