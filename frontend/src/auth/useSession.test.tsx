import type { Session } from "@supabase/supabase-js";
import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSession } from "./useSession";

const auth = vi.hoisted(() => ({
  emit: (() => {}) as (event: string, session: unknown) => void,
  unsubscribe: vi.fn(),
}));
vi.mock("./supabase", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (callback: typeof auth.emit) => {
        auth.emit = callback;
        return { data: { subscription: { unsubscribe: auth.unsubscribe } } };
      },
    },
  },
}));

it("follows loading, signed out, signed in and signed out again", () => {
  const { result, unmount } = renderHook(useSession);
  expect(result.current).toBeUndefined();

  act(() => auth.emit("INITIAL_SESSION", null));
  expect(result.current).toBeNull();

  const session = { access_token: "abc" } as Session;
  act(() => auth.emit("SIGNED_IN", session));
  expect(result.current).toBe(session);

  act(() => auth.emit("SIGNED_OUT", null));
  expect(result.current).toBeNull();

  unmount();
  expect(auth.unsubscribe).toHaveBeenCalled();
});
