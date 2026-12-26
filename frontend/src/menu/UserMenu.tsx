import type { User } from "@supabase/supabase-js";
import { useState } from "react";
import { applyTheme, readTheme, type Theme } from "../theme/theme";
import { displayName, initials } from "./person";
import "./menu.css";

const THEMES: [Theme, string][] = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "System"],
];

export function UserMenu({
  user,
  onSignOut,
}: {
  user: User;
  onSignOut: () => void;
}) {
  const name = displayName(user);
  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-label={`User menu for ${name}`}
        popoverTarget="user-menu"
      >
        {initials(name)}
      </button>
      <div id="user-menu" className="user-menu" popover="auto">
        <p className="user-name">{name}</p>
        {user.email !== name && <p>{user.email}</p>}
        <ThemeChoice />
        <button type="button" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </>
  );
}

function ThemeChoice() {
  const [theme, setTheme] = useState(readTheme);

  function choose(next: Theme) {
    applyTheme(next);
    setTheme(next);
  }

  return (
    <fieldset>
      <legend>Theme</legend>
      {THEMES.map(([value, label]) => (
        <label key={value}>
          <input
            type="radio"
            name="theme"
            checked={theme === value}
            onChange={() => choose(value)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  );
}
