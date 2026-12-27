import { Fragment } from "react";

/** An email or web address that wraps after its @ or before a dot, not in the middle of a word. */
export function Address({ children }: { children: string }) {
  return (
    <span className="address">
      {children.split(/(?<=@)|(?=\.)/).map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </span>
  );
}
