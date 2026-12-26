// A stand-in for Supabase Auth, with just the calls the app makes.
import { generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { createServer } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { ada, sam } from "./people.ts";
import type { Person } from "./people.ts";

const port = Number(process.argv[2]);
if (!port) throw new Error("Usage: node e2e/fake-supabase.ts <port>");

const issuer = `http://localhost:${port}/auth/v1`;
const lifetimeSeconds = 3600;
const apiVersion = "2024-01-01";
const keyId = randomUUID();
const { privateKey, publicKey } = generateKeyPairSync("ec", {
  namedCurve: "P-256",
});
const signatureFormat = "ieee-p1363" as const;

const users = [ada, sam].map((person) => ({
  person,
  user: {
    id: randomUUID(),
    aud: "authenticated",
    role: "authenticated",
    email: person.email,
    app_metadata: { provider: "email" },
    user_metadata: person.displayName
      ? { display_name: person.displayName }
      : {},
    created_at: new Date().toISOString(),
  },
}));

type User = (typeof users)[number]["user"];
type Session = { id: string; user: User };
type Body = Partial<Person> & { refresh_token?: string };

// Signing out removes the session, and its refresh token with it.
const sessions = new Map<string, Session>();
const refreshTokens = new Map<string, Session>();

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

function accessToken({ id, user }: Session, expiresAt: number): string {
  const header = { alg: "ES256", kid: keyId, typ: "JWT" };
  const claims = {
    iss: issuer,
    aud: user.aud,
    sub: user.id,
    email: user.email,
    role: user.role,
    user_metadata: user.user_metadata,
    session_id: id,
    iat: expiresAt - lifetimeSeconds,
    exp: expiresAt,
  };
  const content = `${encode(header)}.${encode(claims)}`;
  const signature = sign("sha256", Buffer.from(content), {
    key: privateKey,
    dsaEncoding: signatureFormat,
  });
  return `${content}.${signature.toString("base64url")}`;
}

function sessionOf(request: IncomingMessage): Session | undefined {
  const token = request.headers.authorization?.replace(/^Bearer /, "") ?? "";
  const [header, claims, signature] = token.split(".");
  if (!signature) return undefined;
  const signed = verify(
    "sha256",
    Buffer.from(`${header}.${claims}`),
    { key: publicKey, dsaEncoding: signatureFormat },
    Buffer.from(signature, "base64url"),
  );
  if (!signed) return undefined;
  const { session_id, exp } = JSON.parse(
    Buffer.from(claims, "base64url").toString(),
  );
  return exp * 1000 > Date.now() ? sessions.get(session_id) : undefined;
}

function send(response: ServerResponse, status: number, body?: object) {
  response.writeHead(status, {
    "Content-Type": "application/json",
    "X-Supabase-Api-Version": apiVersion,
  });
  response.end(body && JSON.stringify(body));
}

const refuse = (
  response: ServerResponse,
  status: number,
  code: string,
  message: string,
) => send(response, status, { code, message });

function sendTokens(response: ServerResponse, session: Session) {
  const expiresAt = Math.floor(Date.now() / 1000) + lifetimeSeconds;
  const refreshToken = randomUUID();
  sessions.set(session.id, session);
  refreshTokens.set(refreshToken, session);
  send(response, 200, {
    access_token: accessToken(session, expiresAt),
    token_type: "bearer",
    expires_in: lifetimeSeconds,
    expires_at: expiresAt,
    refresh_token: refreshToken,
    user: session.user,
  });
}

function signInWithPassword(response: ServerResponse, body: Body) {
  const match = users.find(
    ({ person }) =>
      person.email === body.email && person.password === body.password,
  );
  if (!match) {
    refuse(response, 400, "invalid_credentials", "Invalid login credentials");
    return;
  }
  sendTokens(response, { id: randomUUID(), user: match.user });
}

function refresh(response: ServerResponse, body: Body) {
  const token = body.refresh_token ?? "";
  const session = refreshTokens.get(token);
  refreshTokens.delete(token);
  if (!session || !sessions.has(session.id)) {
    refuse(
      response,
      400,
      "refresh_token_not_found",
      "Invalid Refresh Token: Refresh Token Not Found",
    );
    return;
  }
  sendTokens(response, session);
}

function signOut(response: ServerResponse, session: Session, scope: string) {
  for (const other of sessions.values()) {
    const ends =
      other.id === session.id ||
      (scope !== "local" && other.user === session.user);
    if (ends) sessions.delete(other.id);
  }
  send(response, 204);
}

function publicKeys() {
  const jwk = publicKey.export({ format: "jwk" });
  return {
    keys: [
      { ...jwk, kid: keyId, alg: "ES256", use: "sig", key_ops: ["verify"] },
    ],
  };
}

async function readBody(request: IncomingMessage): Promise<Body> {
  let text = "";
  for await (const chunk of request) text += chunk;
  try {
    return JSON.parse(text || "{}") ?? {};
  } catch {
    return {};
  }
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? "/", issuer);
  const grant = url.searchParams.get("grant_type");
  const route = `${request.method} ${url.pathname}${grant ? ` ${grant}` : ""}`;
  const body = await readBody(request);
  const session = sessionOf(request);

  if (route === "GET /auth/v1/.well-known/jwks.json") {
    send(response, 200, publicKeys());
  } else if (route === "POST /auth/v1/token password") {
    signInWithPassword(response, body);
  } else if (route === "POST /auth/v1/token refresh_token") {
    refresh(response, body);
  } else if (route === "GET /auth/v1/user") {
    if (session) send(response, 200, session.user);
    else refuse(response, 403, "session_not_found", "Session not found");
  } else if (route === "POST /auth/v1/logout") {
    if (session) {
      signOut(response, session, url.searchParams.get("scope") ?? "global");
    } else refuse(response, 403, "session_not_found", "Session not found");
  } else {
    refuse(response, 404, "not_found", "The fake Supabase has no such route");
  }
}

createServer((request, response) => {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Expose-Headers", "X-Supabase-Api-Version");
  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE",
      "Access-Control-Allow-Headers":
        request.headers["access-control-request-headers"] ?? "",
    });
    response.end();
    return;
  }
  handle(request, response).catch((error) => {
    console.error(error);
    response.destroy();
  });
}).listen(port, "127.0.0.1", () => console.log(`Fake Supabase on ${issuer}`));
