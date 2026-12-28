import { useQueryClient } from "@tanstack/react-query";
import { act, fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import { comeBack, renderPiece } from "../testing/renderPage";
import { LinkField, linkIn } from "./LinkField";

const acme = { id: 7, name: "Acme" };
const zenith = { id: 9, name: "Zenith" };

const KINDS = [
  ["organization", "Organization"],
  ["contact", "Contact"],
] as const;

let saved: number | null | undefined;

/** A form whose record and lists can load again while it is open. */
function Form({
  kind,
  chosen,
}: {
  kind: "organization" | "contact";
  chosen?: number;
}) {
  const queryClient = useQueryClient();
  const [link, setLink] = useState(chosen);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        saved = linkIn(new FormData(event.currentTarget), kind);
      }}
    >
      <LinkField kind={kind} owner="deal" chosen={link} />
      <button
        type="button"
        onClick={() => {
          setLink(undefined);
          void queryClient.invalidateQueries();
        }}
      >
        Load again
      </button>
      <button type="submit">Save</button>
    </form>
  );
}

const select = (label: string) =>
  screen.getByLabelText<HTMLSelectElement>(label);
const shown = (label: string) => select(label).selectedOptions[0]?.textContent;
const click = (name: string) =>
  act(async () => fireEvent.click(screen.getByRole("button", { name })));
const choose = (label: string, value: string) =>
  fireEvent.change(select(label), { target: { value } });

/** Opens the form. Its list loads as the first of the lists, then as the second. */
async function open(
  kind: "organization" | "contact",
  chosen: number | undefined,
  first: object[],
  second: object[] | Promise<object[]> = first,
) {
  saved = undefined;
  let loads = 0;
  renderPiece(<Form kind={kind} chosen={chosen} />, {
    [`GET /api/${kind}s`]: () => (loads++ ? second : first),
  });
  await screen.findByRole("option", { name: "None" });
}

it.each(KINDS)(
  "asks for another %s when the chosen one is gone, and never saves none instead",
  async (kind, label) => {
    await open(kind, 7, [zenith]);
    expect(shown(label)).toBe(`Deleted ${kind}`);
    await click("Save");
    expect(select(label).validationMessage).toBe(
      `That ${kind} no longer exists. Choose another.`,
    );
    expect(saved).toBeUndefined();
    choose(label, "9");
    expect(screen.queryByRole("option", { name: /^Deleted/ })).toBeNull();
    await click("Save");
    expect(saved).toBe(9);
  },
);

it.each(KINDS)(
  "saves no %s once the person chooses None for a deleted one",
  async (kind, label) => {
    await open(kind, 7, [zenith]);
    choose(label, "");
    await click("Save");
    expect(saved).toBeNull();
  },
);

it.each(KINDS)(
  "keeps the %s it opened with when it goes from the list and the record",
  async (kind, label) => {
    await open(kind, 7, [acme, zenith], [zenith]);
    expect(shown(label)).toBe("Acme");
    await click("Load again");
    await screen.findByRole("option", { name: `Deleted ${kind}` });
    expect(shown(label)).toBe(`Deleted ${kind}`);
    await click("Save");
    expect(saved).toBeUndefined();
  },
);

it.each(KINDS)(
  "keeps a %s chosen here when it goes from the list",
  async (kind, label) => {
    await open(kind, undefined, [acme, zenith], [acme]);
    choose(label, "9");
    await click("Load again");
    await screen.findByRole("option", { name: `Deleted ${kind}` });
    expect(shown(label)).toBe(`Deleted ${kind}`);
    await click("Save");
    expect(saved).toBeUndefined();
  },
);

it("keeps the choice when the list loads again with it", async () => {
  await open("organization", 7, [acme, zenith]);
  choose("Organization", "9");
  await click("Load again");
  expect(shown("Organization")).toBe("Zenith");
  await click("Save");
  expect(saved).toBe(9);
});

it("keeps the keyboard on a deleted choice while the list loads again", async () => {
  const neverLoads = new Promise<object[]>(() => {});
  await open("organization", 7, [zenith], neverLoads);
  select("Organization").focus();
  await comeBack();
  // TanStack tells the form a moment later that the list is loading.
  await act(() => new Promise((drawn) => setTimeout(drawn, 10)));
  expect(document.activeElement).toBe(select("Organization"));
  expect(shown("Organization")).toBe("Deleted organization");
});
