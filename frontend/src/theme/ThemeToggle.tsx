import { useState } from "react";
import { applyTheme, readTheme } from "./theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState(readTheme);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }

  return (
    <button type="button" aria-pressed={theme === "dark"} onClick={toggle}>
      Dark mode
    </button>
  );
}
