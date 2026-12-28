import type { User } from "@supabase/supabase-js";
import { useRef, useState, type KeyboardEvent } from "react";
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
  const menu = useRef<HTMLDivElement>(null);

  // A popover stays open when Tab leaves it, and would cover what gets focus.
  function closeOnTabOut(event: KeyboardEvent, backwards: boolean) {
    if (event.key === "Tab" && event.shiftKey === backwards)
      menu.current?.hidePopover();
  }

  return (
    <>
      <button
        type="button"
        className="menu-button"
        // With the initials, for people who say what they see to click it.
        aria-label={`User menu for ${name}, ${initials(name)}`}
        popoverTarget="user-menu"
        onKeyDown={(event) => closeOnTabOut(event, true)}
      >
        {initials(name)}
      </button>
      <div ref={menu} id="user-menu" className="user-menu" popover="auto">
        <p className="user-name">{name}</p>
        {user.email !== name && <p>{user.email}</p>}
        <ThemeChoice />
        <button
          type="button"
          className="outlined"
          onClick={onSignOut}
          onKeyDown={(event) => closeOnTabOut(event, false)}
        >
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
