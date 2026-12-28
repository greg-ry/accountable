import { beforeEach, expect, it, vi } from "vitest";
import { api, ApiError, messageFor } from "./client";

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock("../auth/apiFetch", () => ({ apiFetch }));

beforeEach(() => {
  apiFetch.mockReset();
});

function answer(status: number, body?: unknown) {
  apiFetch.mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
}

it("sends JSON and gives back the JSON answer", async () => {
  answer(201, { id: 1, name: "Acme" });
  expect(await api("POST", "/api/organizations", { name: "Acme" })).toEqual({
    id: 1,
    name: "Acme",
  });
  expect(apiFetch).toHaveBeenCalledWith("/api/organizations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"name":"Acme"}',
  });
});

it("sends no body when there is none", async () => {
  answer(200, []);
  await api("GET", "/api/organizations");
  expect(apiFetch).toHaveBeenCalledWith("/api/organizations", {
    method: "GET",
  });
});

it("gives undefined for a 204", async () => {
  answer(204);
  expect(await api("DELETE", "/api/organizations/1")).toBeUndefined();
});

const WENT_WRONG = "Something went wrong. Try again.";

it.each([
  ["a text detail", 409, { detail: "It was deleted." }, "It was deleted."],
  [
    "a list of refused fields",
    422,
    { detail: [{ loc: ["body", "name"], msg: "String too short" }] },
    "Check the fields and try again.",
  ],
  ["a 500", 500, { detail: "Traceback" }, WENT_WRONG],
  ["a 503 without JSON", 503, undefined, WENT_WRONG],
  ["a 404 without a detail", 404, null, WENT_WRONG],
])("explains %s", async (_case, status, body, message) => {
  answer(status, body);
  const error = await api("GET", "/api/x").catch((error: unknown) => error);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({ status, message });
});

it("explains that there is no connection", async () => {
  apiFetch.mockRejectedValue(new TypeError("Failed to fetch"));
  await expect(api("GET", "/api/x")).rejects.toThrow(
    "Can't reach Accountable. Check your connection and try again.",
  );
});

it("doesn't show the text of an error that isn't meant for people", () => {
  expect(messageFor(new ApiError(409, "It was deleted."))).toBe(
    "It was deleted.",
  );
  expect(messageFor(new TypeError("x is not a function"))).toBe(WENT_WRONG);
});
