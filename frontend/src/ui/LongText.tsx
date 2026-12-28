import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import "./ui.css";

/** Text in an entry of a list, after a label such as "Call: ". The start of it, when it is long. */
export function LongText({
  label,
  text,
  className = "",
}: {
  label: string;
  text: string;
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const paragraph = useRef<HTMLParagraphElement>(null);
  const start = startOf(text);
  const isLong = start !== text;

  function toggle() {
    flushSync(() => setIsOpen(!isOpen));
    // Its start can be far above, once the text under it is gone.
    if (isOpen) paragraph.current!.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <p ref={paragraph} className={`lines long-text ${className}`}>
        {label}
        {isLong && !isOpen ? `${start}…` : text}
      </p>
      {isLong && (
        <button
          type="button"
          className="quiet show-more"
          aria-expanded={isOpen}
          onClick={toggle}
        >
          {isOpen ? "Show less" : "Show more"}
        </button>
      )}
    </>
  );
}

/** At most 5 lines and 300 characters, cut at a word unless that would lose over half. */
function startOf(text: string): string {
  const lines = text.split("\n").slice(0, 5).join("\n");
  const [start] =
    /^.{150,300}(?!\S)/su.exec(lines) ?? /^.{0,300}/su.exec(lines)!;
  return start;
}
