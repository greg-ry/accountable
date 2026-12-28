import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { apiFetch } from "./apiFetch";
import { setRefused, wasRefused } from "./refusal";

const auth = vi.hoisted(() => ({ getSession: vi.fn(), signOut: vi.fn() }));
vi.mock("./supabase", () => ({ supabase: { auth } }));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  setRefused(false);
  vi.stubGlobal("fetch", fetchMock);
  auth.getSession.mockResolvedValue({
    data: { session: { access_token: "abc" } },
    error: null,
  });
});
afterEach(() => vi.unstubAllGlobals());

it("sends the access token", async () => {
  fetchMock.mockResolvedValue(new Response(null));
  await apiFetch("/api/health");
  const [path, init] = fetchMock.mock.calls[0];
  expect(path).toBe("/api/health");
  expect(init.headers.get("Authorization")).toBe("Bearer abc");
  expect(auth.signOut).not.toHaveBeenCalled();
});

it("sends the method, body and headers it is given, with the token", async () => {
  fetchMock.mockResolvedValue(new Response(null));
  await apiFetch("/api/x", {
    method: "POST",
    body: "{}",
    headers: { "Content-Type": "application/json" },
  });
  const init = fetchMock.mock.calls[0][1];
  expect(init).toMatchObject({ method: "POST", body: "{}" });
  expect(Object.fromEntries(init.headers)).toEqual({
    authorization: "Bearer abc",
    "content-type": "application/json",
  });
});

it("signs out this browser on a 401", async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
  expect((await apiFetch("/api/health")).status).toBe(401);
  expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  expect(wasRefused()).toBe(true);
});

it("stays signed in on a 503", async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
  await apiFetch("/api/health");
  expect(wasRefused()).toBe(false);
  expect(auth.signOut).not.toHaveBeenCalled();
});

it("stays signed in when the backend is unreachable", async () => {
  fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
  await expect(apiFetch("/api/health")).rejects.toThrow("Failed to fetch");
  expect(auth.signOut).not.toHaveBeenCalled();
});

it("stays signed in when the token can't be refreshed for now", async () => {
  auth.getSession.mockResolvedValue({
    data: { session: null },
    error: new AuthRetryableFetchError("offline", 0),
  });
  await expect(apiFetch("/api/health")).rejects.toThrow("offline");
  expect(fetchMock).not.toHaveBeenCalled();
  expect(auth.signOut).not.toHaveBeenCalled();
});
