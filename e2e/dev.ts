// Starts the backend and the frontend together, and with --fake a fake
// Supabase too. Stopping one stops them all.
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess, SpawnOptions } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

const root = join(import.meta.dirname, "..");
const fake = process.argv.includes("--fake");
const ports = { backend: 8000, frontend: 5173, fake: 8210 };

if (!fake && !existsSync(join(root, ".env"))) {
  console.error(
    "There is no .env file. Add one with DATABASE_URL, SUPABASE_URL and " +
      "SUPABASE_PUBLISHABLE_KEY, or run `npm run dev:fake`.",
  );
  process.exit(1);
}

// Environment variables win over .env, so the fake settings need no .env.
const env = {
  ...process.env,
  BACKEND_URL: `http://localhost:${ports.backend}`,
  ...(fake && {
    SUPABASE_URL: `http://localhost:${ports.fake}`,
    SUPABASE_PUBLISHABLE_KEY: "fake-key",
    DATABASE_URL: "sqlite:///dev-fake.db",
  }),
};

const children: ChildProcess[] = [];
let stopping = false;

function stop(child: ChildProcess) {
  // Windows has no signals: end the child and everything it started.
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(child.pid), "/t", "/f"]);
  } else {
    child.kill("SIGTERM");
  }
}

function stopAll(exitCode: number) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) {
    if (child.exitCode === null) stop(child);
  }
}

function start(command: string, args: string[], options: SpawnOptions = {}) {
  const child = spawn(command, args, {
    cwd: root,
    env,
    stdio: ["ignore", "inherit", "inherit"],
    ...options,
  });
  child.on("error", (error) => {
    console.error(`Could not start ${command}: ${error.message}`);
    stopAll(1);
  });
  child.on("exit", (code) => stopAll(code ?? 1));
  children.push(child);
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => stopAll(0));
}

if (fake) {
  start(process.execPath, ["e2e/fake-supabase.ts", String(ports.fake)]);
}
start("uv", [
  "run",
  ...(fake ? [] : ["--env-file", ".env"]),
  ...["uvicorn", "backend.main:app", "--port", String(ports.backend)],
  ...["--reload", "--reload-dir", "backend"],
]);
// Vite is run by node itself, as npm needs a shell on Windows.
start(
  process.execPath,
  [
    join(root, "node_modules/vite/bin/vite.js"),
    ...["--port", String(ports.frontend), "--strictPort"],
  ],
  { cwd: join(root, "frontend") },
);
