import { useQuery } from "@tanstack/react-query";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { Link } from "react-router";
import { api } from "../api/client";
import type { SearchResult } from "../api/types";
import { SHORT_TEXT } from "../ui/inputProps";
import { PageState } from "../ui/PageState";
import "./search.css";

const GROUPS = [
  { kind: "organization", label: "Organizations", path: "/organizations" },
  { kind: "contact", label: "Contacts", path: "/contacts" },
  { kind: "deal", label: "Deals", path: "/deals" },
] as const;

/** Finds records by name from any page. */
export function SearchBox() {
  const [text, setText] = useState("");
  // The text to ask for. Empty until the person has stopped typing.
  const [wanted, setWanted] = useState("");
  const [open, setOpen] = useState(false);
  // Goes up when results from before must not be seen again.
  const [round, setRound] = useState(0);
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Nothing while it is closed, so that opening it asks again.
  const asked = open ? wanted : "";
  const path = `/api/search?q=${encodeURIComponent(asked)}`;
  const { data, error, isPlaceholderData } = useQuery({
    queryKey: [path, round],
    queryFn: () => api<SearchResult[]>("GET", path),
    enabled: asked !== "",
    // Never shows results from before, which may have been renamed or deleted.
    gcTime: 0,
    // Until the next ones are there, so that the list doesn't jump while typing.
    placeholderData: (before, query) =>
      before?.length && query?.queryKey[1] === round ? before : undefined,
  });
  const isShown = open && text.trim() !== "";

  useEffect(() => {
    const pause = setTimeout(() => setWanted(text.trim()), 200);
    return () => clearTimeout(pause);
  }, [text]);

  // A reload can take away the result that has the keyboard.
  useEffect(() => {
    if (isShown && document.activeElement === document.body)
      box.current?.focus();
  }, [isShown, data]);

  const startAgain = () => setRound(round + 1);

  function openList() {
    if (!isShown || error) startAgain();
    setOpen(true);
  }

  function change(next: string) {
    setText(next);
    setWanted("");
    openList();
  }

  function leaveForPage() {
    change("");
    // The next Tab goes to the first control of the page that opens.
    document.querySelector("main")?.focus();
  }

  const links = () => [...(list.current?.querySelectorAll("a") ?? [])];

  function moveFocus(step: 1 | -1) {
    const stops: (Element | null)[] = [box.current, ...links()];
    const next = stops[stops.indexOf(document.activeElement) + step];
    (next as HTMLElement | undefined)?.focus();
  }

  function openFirst() {
    const [first] = links();
    if (first) first.click();
    else if (error) startAgain();
  }

  function onKeyDown(event: KeyboardEvent) {
    // The key belongs to an input method. Safari tells only by the code 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter") {
      // Also keeps the browser from following the result in focus.
      if (isPlaceholderData) event.preventDefault();
      else if (event.target === box.current) openFirst();
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (isShown) moveFocus(1);
      else openList();
    }
    if (event.key === "ArrowUp" && isShown) {
      event.preventDefault();
      moveFocus(-1);
    }
    if (event.key === "Escape") {
      // Some browsers would empty the box at once.
      event.preventDefault();
      if (!isShown) return change("");
      box.current?.focus();
      setOpen(false);
    }
  }

  return (
    <div role="search" className="search">
      <div
        // Only hears the keys and the focus of what is inside it.
        role="presentation"
        onKeyDown={onKeyDown}
        onBlur={({ currentTarget, target, relatedTarget }) => {
          // Only the window lost focus, and gives it back to the same place.
          if (document.activeElement === target) return;
          if (!currentTarget.contains(relatedTarget)) setOpen(false);
        }}
      >
        <input
          ref={box}
          type="search"
          aria-label="Search"
          placeholder="Search by name"
          autoComplete="off"
          {...SHORT_TEXT}
          value={text}
          onChange={(event) => change(event.target.value)}
          onClick={openList}
        />
        {isShown && (
          // Cuts the scrollbar of the list to its own rounded corners.
          <div className="search-panel">
            {/* Takes focus from a click between the results, which would close it. */}
            <div
              ref={list}
              className="search-results"
              tabIndex={-1}
              aria-busy={isPlaceholderData}
            >
              {error && <PageState error={error} missingText="" />}
              {!error && !data && <p>Loading…</p>}
              {data?.length === 0 && <p>Nothing found.</p>}
              {data && <Results results={data} onChoose={leaveForPage} />}
            </div>
          </div>
        )}
      </div>
      {/* Always here, so that a screen reader notices when it changes. */}
      <p role="status" className="for-screen-readers">
        {data && !isPlaceholderData && countOf(data)}
      </p>
    </div>
  );
}

/** As for a new tab or window, or a download. The page here stays. */
const opensElsewhere = (click: MouseEvent) =>
  click.metaKey || click.ctrlKey || click.shiftKey || click.altKey;

const countOf = ({ length }: SearchResult[]) =>
  length === 1 ? "1 result" : `${length} results`;

function Results({
  results,
  onChoose,
}: {
  results: SearchResult[];
  onChoose(): void;
}) {
  return GROUPS.map(({ kind, label, path }) => {
    const group = results.filter((result) => result.kind === kind);
    return (
      group.length > 0 && (
        <section key={kind}>
          <h2>{label}</h2>
          <ul aria-label={label}>
            {group.map(({ id, name, detail }) => (
              <li key={id}>
                <Link
                  to={`${path}/${id}`}
                  onClick={(event) => {
                    if (!opensElsewhere(event)) onChoose();
                  }}
                >
                  <span>{name}</span>
                  {detail && <span className="soft">{detail}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )
    );
  });
}
