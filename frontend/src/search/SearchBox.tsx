import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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
  const box = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Nothing while it is closed, so that opening it asks again.
  const asked = open ? wanted : "";
  const path = `/api/search?q=${encodeURIComponent(asked)}`;
  const { data, error, refetch } = useQuery({
    queryKey: [path],
    queryFn: () => api<SearchResult[]>("GET", path),
    enabled: asked !== "",
    // Never shows results from before, which may have been renamed or deleted.
    gcTime: 0,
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

  function change(next: string) {
    setText(next);
    setWanted("");
    setOpen(true);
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
    else if (error) void refetch();
  }

  function onKeyDown(event: KeyboardEvent) {
    // The key belongs to an input method. Safari tells only by the code 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter" && event.target === box.current) openFirst();
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (isShown) moveFocus(event.key === "ArrowDown" ? 1 : -1);
      else setOpen(true);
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
        onBlur={({ currentTarget, relatedTarget }) => {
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
          onClick={() => setOpen(true)}
        />
        {isShown && (
          // Takes focus from a click between the results, which would close it.
          <div ref={list} className="search-results" tabIndex={-1}>
            {error && <PageState error={error} missingText="" />}
            {!error && !data && <p>Loading…</p>}
            {data?.length === 0 && <p>Nothing found.</p>}
            {data && <Results results={data} onChoose={leaveForPage} />}
          </div>
        )}
      </div>
      {/* Always here, so that a screen reader notices when it changes. */}
      <p role="status" className="for-screen-readers">
        {data && countOf(data)}
      </p>
    </div>
  );
}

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
                <Link to={`${path}/${id}`} onClick={onChoose}>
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
