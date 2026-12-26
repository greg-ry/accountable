export type Theme = "light" | "dark" | "system";

// Keep the key and the rules in step with the inline script in index.html.
const STORAGE_KEY = "accountable-theme";
const DEVICE_IS_DARK = "(prefers-color-scheme: dark)";

// The choice, held here only when storage refuses it.
let unsaved: Theme | undefined;

export function readTheme(): Theme {
  if (unsaved) return unsaved;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === "dark" || saved === "system" ? saved : "light";
  } catch {
    return "light";
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = resolveTheme(theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
    unsaved = undefined;
  } catch {
    unsaved = theme;
  }
}

export function watchSystemTheme(): () => void {
  const device = matchMedia(DEVICE_IS_DARK);
  const follow = () => {
    if (readTheme() === "system") applyTheme("system");
  };
  device.addEventListener("change", follow);
  return () => device.removeEventListener("change", follow);
}

function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme !== "system") return theme;
  return matchMedia(DEVICE_IS_DARK).matches ? "dark" : "light";
}
