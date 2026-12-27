import { apiFetch } from "../auth/apiFetch";

const NO_CONNECTION =
  "Can't reach Accountable. Check your connection and try again.";
const WENT_WRONG = "Something went wrong. Try again.";
const REFUSED_FIELDS = "Check the fields and try again.";

/** Its message is ready to show. The status is 0 when there was no answer. */
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** What to show for any error, as only the message of an ApiError is written for people. */
export function messageFor(error: unknown): string {
  return error instanceof ApiError ? error.message : WENT_WRONG;
}

/** The path is the whole one, such as "/api/organizations". */
export async function api<T>(
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await send(path, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  if (!response.ok)
    throw new ApiError(response.status, await refusalMessage(response));
  return response.status === 204 ? (undefined as T) : response.json();
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await apiFetch(path, init);
  } catch {
    throw new ApiError(0, NO_CONNECTION);
  }
}

async function refusalMessage(response: Response): Promise<string> {
  if (response.status >= 500) return WENT_WRONG;
  const answer = await response.json().catch(() => null);
  if (typeof answer?.detail === "string") return answer.detail;
  return response.status === 422 ? REFUSED_FIELDS : WENT_WRONG;
}
