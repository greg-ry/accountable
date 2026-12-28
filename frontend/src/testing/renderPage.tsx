import type { Session } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, vi } from "vitest";
import { App } from "../App";
import { newQueryClient } from "../api/queries";
import { supabase } from "../auth/supabase";
import { fakeDevice } from "../theme/fakeDevice";

const session = {
  access_token: "abc",
  user: { id: "ada", email: "ada@example.com", user_metadata: {} },
} as unknown as Session;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/**
 * Renders the signed-in app at a path. Answers are keyed by request, such as
 * "GET /api/organizations". One can be a Response, for an error, or a function
 * of what was sent.
 */
export function renderPage(path: string, answers: Record<string, unknown>) {
  fakeServer(answers);
  window.history.replaceState(null, "", path);
  return render(<App />);
}

/** Renders one piece of the app, such as a dialog, with answers like renderPage's. */
export function renderPiece(
  piece: ReactElement,
  answers: Record<string, unknown>,
) {
  fakeServer(answers);
  return render(
    <QueryClientProvider client={newQueryClient()}>
      {piece}
    </QueryClientProvider>,
  );
}

/** The person comes back to the window, and what is on screen begins to reload. */
export const comeBack = () =>
  act(async () => window.dispatchEvent(new Event("focus")));

function fakeServer(answers: Record<string, unknown>) {
  fakeDevice();
  signInWithoutSupabase();
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const request = `${init.method} ${url}`;
    if (!(request in answers)) throw new Error(`No answer for ${request}`);
    const answer = answers[request];
    const body =
      typeof answer === "function"
        ? await answer(init.body && JSON.parse(init.body as string))
        : answer;
    if (body instanceof Response) return body.clone();
    return body === undefined
      ? new Response(null, { status: 204 })
      : Response.json(body);
  });
}

function signInWithoutSupabase() {
  vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session },
    error: null,
  });
  vi.spyOn(supabase.auth, "onAuthStateChange").mockImplementation(
    (callback) => {
      callback("INITIAL_SESSION", session);
      const subscription = { id: "", callback, unsubscribe: () => {} };
      return { data: { subscription } };
    },
  );
}
