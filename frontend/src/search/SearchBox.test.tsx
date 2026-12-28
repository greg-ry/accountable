import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { useChange } from "../api/queries";
import type { SearchResult } from "../api/types";
import { comeBack, renderPage, renderPiece } from "../testing/renderPage";
import { SearchBox } from "./SearchBox";

const acme: SearchResult = {
  kind: "organization",
  id: 7,
  name: "Acme",
  detail: "Tools",
};
const ana: SearchResult = {
  kind: "contact",
  id: 5,
  name: "Ana Acme",
  detail: null,
};
const renewal: SearchResult = {
  kind: "deal",
  id: 9,
  name: "Acme renewal",
  detail: "Acme",
};
const all = [acme, ana, renewal];

let asked: string[];
let answers: Record<string, unknown>;

const answer = (text: string, results: unknown) => {
  answers[`GET /api/search?q=${encodeURIComponent(text)}`] = () => {
    asked.push(text);
    return results;
  };
};

/** An answer that waits until the function it gives back is called. */
function slowAnswer(text: string, results: SearchResult[]) {
  let send = () => {};
  const sent = new Promise((resolve) => (send = () => resolve(results)));
  answer(text, sent);
  return async () => {
    send();
    await pass(0);
  };
}

const box = () =>
  screen.getByRole<HTMLInputElement>("searchbox", { name: "Search" });
async function pass(ms: number) {
  await act(() => vi.advanceTimersByTimeAsync(ms));
  // Then what that set off: asking, and drawing the answer.
  for (let turn = 0; turn < 3; turn++)
    await act(() => vi.advanceTimersByTimeAsync(0));
}
const type = (text: string) =>
  fireEvent.change(box(), { target: { value: text } });
const press = (key: string, more = {}) =>
  fireEvent.keyDown(document.activeElement!, { key, ...more });
const results = () =>
  within(screen.getByRole("search"))
    .queryAllByRole("link")
    .map((link) => link.getAttribute("href"));
const count = () => within(screen.getByRole("search")).getByRole("status");
const everything = ["/organizations/7", "/contacts/5", "/deals/9"];

async function searchFor(text: string) {
  box().focus();
  type(text);
  await pass(200);
}

beforeEach(async () => {
  vi.useFakeTimers();
  asked = [];
  answers = { "GET /api/contacts": [] };
  answer("acme", all);
  // Never asked for. It is here because only a request with an answer is noted.
  answer("", []);
  renderPage("/contacts", answers);
  await pass(0);
});
afterEach(() => vi.useRealTimers());

it("asks once, 200 ms after the last letter, with the spaces around it left out", async () => {
  answer("ac", []);
  box().focus();
  type("ac");
  await pass(199);
  type(" acme ");
  await pass(199);
  expect(asked).toEqual([]);
  expect(screen.getByText("Loading…")).toBeTruthy();
  await pass(1);
  expect(asked).toEqual(["acme"]);
  expect(results()).toEqual(everything);
  await pass(1000);
  expect(asked).toEqual(["acme"]);
});

it("doesn't ask for spaces", async () => {
  await searchFor("  ");
  expect(asked).toEqual([]);
  expect(screen.queryByText("Loading…")).toBeNull();
});

it("sends every character as it was typed", async () => {
  answer("50% & a/b?", [acme]);
  await searchFor("50% & a/b?");
  expect(results()).toEqual(["/organizations/7"]);
});

it("groups the results by kind, each with its detail if it has one", async () => {
  await searchFor("acme");
  const search = within(screen.getByRole("search"));
  expect(
    search.getAllByRole("heading").map((heading) => heading.textContent),
  ).toEqual(["Organizations", "Contacts", "Deals"]);
  const inGroup = (name: string) =>
    within(search.getByRole("list", { name })).getByRole("link");
  expect(inGroup("Organizations").textContent).toBe("AcmeTools");
  expect(inGroup("Contacts").textContent).toBe("Ana Acme");
  expect(inGroup("Contacts").children).toHaveLength(1);
  expect(inGroup("Deals").textContent).toBe("Acme renewalAcme");
});

it("leaves out a kind with no results", async () => {
  answer("ana", [ana]);
  await searchFor("ana");
  const search = within(screen.getByRole("search"));
  expect(search.getAllByRole("heading")).toHaveLength(1);
});

it("never shows a slow answer to an earlier text, before or after the later one", async () => {
  const sendEarlier = slowAnswer("ac", [acme]);
  const sendLater = slowAnswer("ana", [ana]);
  await searchFor("ac");
  await searchFor("ana");
  await sendEarlier();
  expect(results()).toEqual([]);
  expect(screen.getByText("Loading…")).toBeTruthy();
  await sendLater();
  expect(results()).toEqual(["/contacts/5"]);
});

const list = () => screen.getByRole("search").querySelector("[aria-busy]");

it("keeps the results before, marked as busy, until the new ones are there", async () => {
  const send = slowAnswer("ana", [ana]);
  await searchFor("acme");
  expect(list()?.getAttribute("aria-busy")).toBe("false");
  expect(count().textContent).toBe("3 results");
  type("ana");
  // At once, then while the answer is on its way.
  for (const wait of [0, 200]) {
    await pass(wait);
    expect(results()).toEqual(everything);
    expect(list()?.getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(count().textContent).toBe("");
  }
  await send();
  expect(results()).toEqual(["/contacts/5"]);
  expect(list()?.getAttribute("aria-busy")).toBe("false");
  expect(count().textContent).toBe("1 result");
});

it("doesn't say that nothing is found for a text it hasn't asked for", async () => {
  answer("zz", []);
  await searchFor("zz");
  type("zza");
  expect(screen.queryByText("Nothing found.")).toBeNull();
  expect(screen.getByText("Loading…")).toBeTruthy();
});

it.each([
  ["emptied", () => type("")],
  ["emptied with spaces", () => type(" ")],
  ["closed", () => press("Escape")],
  ["used to open a result", () => press("Enter")],
])("shows nothing from the search before once it was %s", async (_how, end) => {
  firstPageLoads();
  slowAnswer("ana", [ana]);
  await searchFor("acme");
  end();
  await pass(0);
  await searchFor("ana");
  expect(results()).toEqual([]);
  const search = within(screen.getByRole("search"));
  expect(search.getByText("Loading…")).toBeTruthy();
});

it.each([
  ["on Enter", "bad", () => press("Enter")],
  ["for the next text", "ana", () => type("ana")],
])(
  "shows an error in place of the results before, which don't come back %s",
  async (_when, next, goOn) => {
    answer("bad", new Response(null, { status: 422 }));
    await searchFor("acme");
    await searchFor("bad");
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(results()).toEqual([]);
    slowAnswer(next, [acme]);
    goOn();
    for (const wait of [0, 200]) {
      await pass(wait);
      expect(screen.queryByRole("alert")).toBeNull();
      expect(results()).toEqual([]);
      expect(screen.getByText("Loading…")).toBeTruthy();
    }
  },
);

it("asks again for an earlier text while the list stays open", async () => {
  answer("ana", [ana]);
  await searchFor("acme");
  await searchFor("ana");
  const send = slowAnswer("acme", [renewal]);
  await searchFor("acme");
  expect(results()).toEqual(["/contacts/5"]);
  expect(list()?.getAttribute("aria-busy")).toBe("true");
  await send();
  expect(results()).toEqual(["/deals/9"]);
});

it("keeps the keyboard's place when the new results come", async () => {
  // Now after one that wasn't there.
  const bolt: SearchResult = { ...renewal, id: 1, name: "Acme bolts" };
  const sendNew = slowAnswer("acme r", [bolt, renewal]);
  await searchFor("acme");
  type("acme r");
  for (let time = 0; time < 3; time++) press("ArrowDown");
  const link = screen.getByRole("link", { name: /^Acme renewal/ });
  expect(document.activeElement).toBe(link);
  await pass(200);
  await sendNew();
  expect(results()).toEqual(["/deals/1", "/deals/9"]);
  expect(document.activeElement).toBe(link);
});

it("opens no result of an earlier text with Enter, on that result either", async () => {
  slowAnswer("acme x", [acme]);
  await searchFor("acme");
  const enterOn = (target: Element) => {
    const enter = createEvent.keyDown(target, { key: "Enter" });
    fireEvent(target, enter);
    return enter.defaultPrevented;
  };
  press("ArrowDown");
  // A browser follows the link in focus, unless it is told not to.
  expect(enterOn(document.activeElement!)).toBe(false);
  type("acme x");
  await pass(200);
  expect(enterOn(document.activeElement!)).toBe(true);
  expect(window.location.pathname).toBe("/contacts");
});

it.each([
  ["emptied", () => type("")],
  ["closed", () => press("Escape")],
])("stays closed when an answer comes after it was %s", async (_how, close) => {
  const send = slowAnswer("ac", [acme]);
  await searchFor("ac");
  close();
  await send();
  await pass(1000);
  expect(results()).toEqual([]);
  expect(count().textContent).toBe("");
});

it("doesn't ask at all when it is closed before the 200 ms are over", async () => {
  box().focus();
  type("acme");
  await pass(100);
  press("Escape");
  await pass(1000);
  expect(asked).toEqual([]);
});

it("goes to a chosen result, empties the box and puts the keyboard on the page", async () => {
  answers["GET /api/deals/9"] = () => new Promise(() => {});
  answers["GET /api/deals/9/history"] = () => new Promise(() => {});
  answers["GET /api/deals/9/timeline"] = () => new Promise(() => {});
  await searchFor("acme");
  fireEvent.click(screen.getByRole("link", { name: /^Acme renewal/ }));
  await pass(1000);
  expect(window.location.pathname).toBe("/deals/9");
  expect(box().value).toBe("");
  expect(results()).toEqual([]);
  expect(document.activeElement).toBe(screen.getByRole("main"));
  expect(asked).toEqual(["acme"]);
});

/** The page of the first result, which never finishes loading. */
function firstPageLoads() {
  for (const path of ["", "/history"])
    answers[`GET /api/organizations/7${path}`] = () => new Promise(() => {});
  answers["GET /api/contacts"] = [];
  answers["GET /api/deals"] = [];
}

it("opens the first result with Enter, also when it is the page already open", async () => {
  firstPageLoads();
  for (let time = 0; time < 2; time++) {
    await searchFor("acme");
    press("Enter");
    await pass(0);
    expect(window.location.pathname).toBe("/organizations/7");
    expect(box().value).toBe("");
    expect(results()).toEqual([]);
    expect(document.activeElement).toBe(screen.getByRole("main"));
  }
});

it("does nothing on Enter until the results of the present text are there", async () => {
  firstPageLoads();
  const send = slowAnswer("acme x", [acme]);
  await searchFor("acme");
  type("acme x");
  press("Enter");
  await pass(200);
  press("Enter");
  await send();
  expect(window.location.pathname).toBe("/contacts");
  expect(box().value).toBe("acme x");
  press("Enter");
  expect(window.location.pathname).toBe("/organizations/7");
});

it.each([{ isComposing: true }, { keyCode: 229 }])(
  "leaves the keys to an input method while it is composing, told by %j",
  async (composing) => {
    await searchFor("acme");
    for (const key of ["Enter", "ArrowDown", "Escape"]) press(key, composing);
    expect(window.location.pathname).toBe("/contacts");
    expect(document.activeElement).toBe(box());
    expect(results()).toEqual(everything);
  },
);

it("moves through the results with the arrow keys, and back to the box", async () => {
  await searchFor("acme");
  const links = within(screen.getByRole("search")).getAllByRole("link");
  press("ArrowUp");
  expect(document.activeElement).toBe(box());
  for (const link of [...links, links[2]]) {
    press("ArrowDown");
    expect(document.activeElement).toBe(link);
  }
  for (const stop of [links[1], links[0], box()]) {
    press("ArrowUp");
    expect(document.activeElement).toBe(stop);
  }
});

it("leaves Enter on a result to that result", async () => {
  await searchFor("acme");
  press("ArrowDown");
  press("ArrowDown");
  press("Enter");
  // A browser follows the link in focus by itself, which jsdom doesn't.
  expect(window.location.pathname).toBe("/contacts");
});

it("keeps the page from scrolling on the arrow keys", async () => {
  await searchFor("acme");
  const down = createEvent.keyDown(box(), { key: "ArrowDown" });
  fireEvent(box(), down);
  expect(down.defaultPrevented).toBe(true);
});

it("closes only the list with Escape, from a result too, and then empties the box", async () => {
  await searchFor("acme");
  press("ArrowDown");
  press("Escape");
  expect(results()).toEqual([]);
  expect(box().value).toBe("acme");
  expect(document.activeElement).toBe(box());
  press("Escape");
  expect(box().value).toBe("");
});

it.each([
  ["a click in it", () => fireEvent.click(box())],
  ["the down arrow", () => press("ArrowDown")],
])("opens again with %s, and asks again", async (_how, open) => {
  await searchFor("acme");
  press("Escape");
  await pass(1000);
  answer("acme", [ana]);
  open();
  expect(results()).toEqual([]);
  expect(screen.getByText("Loading…")).toBeTruthy();
  await pass(0);
  expect(results()).toEqual(["/contacts/5"]);
});

it("asks again for a text searched for before", async () => {
  await searchFor("acme");
  type("");
  await pass(200);
  answer("acme", [ana]);
  await searchFor("acme");
  expect(results()).toEqual(["/contacts/5"]);
});

it("closes when the keyboard or a click goes elsewhere, but not within it", async () => {
  await searchFor("acme");
  const [first] = within(screen.getByRole("search")).getAllByRole("link");
  act(() => first.focus());
  expect(results()).toEqual(everything);
  // What a click on a heading, or on the list's scroll bar, gives focus to.
  const list = first.closest<HTMLElement>("[tabindex]")!;
  act(() => list.focus());
  expect(results()).toEqual(everything);
  act(() => screen.getByRole("link", { name: "Deals" }).focus());
  expect(results()).toEqual([]);
  expect(box().value).toBe("acme");
});

it("stays open, with the keyboard where it is, when another window is opened", async () => {
  await searchFor("acme");
  press("ArrowDown");
  const result = document.activeElement!;
  // As a browser does it: the page still says that the result has the focus.
  fireEvent.blur(result);
  expect(results()).toEqual(everything);
  expect(document.activeElement).toBe(result);
});

it.each(["metaKey", "ctrlKey", "shiftKey", "altKey"])(
  "leaves the search as it is after a click with %s, which opens no page here",
  async (key) => {
    await searchFor("acme");
    const link = screen.getByRole("link", { name: /^Acme renewal/ });
    // jsdom can't open it, and says so.
    link.addEventListener("click", (event) => event.preventDefault());
    act(() => link.focus());
    fireEvent.click(link, { [key]: true });
    await pass(200);
    expect(window.location.pathname).toBe("/contacts");
    expect(box().value).toBe("acme");
    expect(results()).toEqual(everything);
    expect(document.activeElement).toBe(link);
  },
);

it("leaves the up arrow alone while the list is closed", async () => {
  await searchFor("acme");
  press("Escape");
  const up = createEvent.keyDown(box(), { key: "ArrowUp" });
  fireEvent(box(), up);
  expect(up.defaultPrevented).toBe(false);
  expect(list()).toBeNull();
});

it("says when nothing is found, and how many are", async () => {
  answer("zz", []);
  await searchFor("zz");
  expect(screen.getByText("Nothing found.")).toBeTruthy();
  expect(count().textContent).toBe("0 results");
  answer("ana", [ana]);
  await searchFor("ana");
  expect(screen.queryByText("Nothing found.")).toBeNull();
  expect(count().textContent).toBe("1 result");
  await searchFor("acme");
  expect(count().textContent).toBe("3 results");
});

it("says when the search fails, and tries again on Enter", async () => {
  answer("bad", new Response(null, { status: 422 }));
  await searchFor("bad");
  const alert = within(screen.getByRole("search")).getByRole("alert");
  expect(alert.textContent).toBe("Check the fields and try again.");
  expect(screen.queryByText("Loading…")).toBeNull();
  expect(screen.queryByText("Nothing found.")).toBeNull();
  expect(count().textContent).toBe("");
  answer("bad", [acme]);
  press("Enter");
  await pass(0);
  expect(screen.queryByRole("alert")).toBeNull();
  expect(results()).toEqual(["/organizations/7"]);
  expect(window.location.pathname).toBe("/contacts");
});

it("gives the keyboard back to the box when the result it is on goes away", async () => {
  cleanup();
  function LateChange() {
    const { mutate } = useChange(async () => {});
    return <button onClick={() => mutate(undefined)}>Change</button>;
  }
  const piece = (
    <MemoryRouter>
      <SearchBox />
      <LateChange />
    </MemoryRouter>
  );
  renderPiece(piece, answers);
  await searchFor("acme");
  press("ArrowDown");
  answer("acme", [ana]);
  // Without focus, as a change that was still being saved.
  fireEvent.click(screen.getByRole("button", { name: "Change" }));
  await pass(0);
  expect(results()).toEqual(["/contacts/5"]);
  expect(document.activeElement).toBe(box());
});

it("keeps the list open and renews it when the person comes back to the window", async () => {
  await searchFor("acme");
  press("ArrowDown");
  press("ArrowDown");
  answer("acme", [ana, renewal]);
  await comeBack();
  await pass(0);
  expect(results()).toEqual(["/contacts/5", "/deals/9"]);
  expect(document.activeElement!.getAttribute("href")).toBe("/contacts/5");
});

it("takes no more than a name can hold", () => {
  expect(box().maxLength).toBe(200);
});
