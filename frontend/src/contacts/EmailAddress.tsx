import { Fragment } from "react";

/** An address that wraps after its @ or before a dot, not in the middle of a word. */
export function EmailAddress({ email }: { email: string }) {
  return (
    <span className="email">
      {email.split(/(?<=@)|(?=\.)/).map((part, index) => (
        <Fragment key={index}>
          <wbr />
          {part}
        </Fragment>
      ))}
    </span>
  );
}
