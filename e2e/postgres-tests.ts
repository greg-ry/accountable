// Runs the backend tests on a throwaway Postgres in Docker, then removes it.
import { spawnSync } from "node:child_process";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";

const name = `accountable-test-${process.pid}-${Date.now()}`;

function docker(...args: string[]): string {
  const result = spawnSync("docker", args, { encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(`docker ${args[0]} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

async function waitUntilItAnswers() {
  for (let attempt = 0; attempt < 120; attempt++) {
    // Over TCP: the server that sets up a new database answers only its socket.
    const ready = ["exec", name, "pg_isready", "-h", "127.0.0.1"];
    if (spawnSync("docker", ready).status === 0) return;
    if (interrupted) break;
    await sleep(500);
  }
  throw new Error("Postgres did not start");
}

let interrupted = false;
// Stay alive on Ctrl-C, so that the container is still removed.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.on(signal, () => (interrupted = true));
}

if (spawnSync("docker", ["info"]).status !== 0) {
  console.error("These tests need Docker. Install it, or start it.");
  process.exit(1);
}

try {
  docker(
    ...["run", "--rm", "-d", "--name", name, "-p", "127.0.0.1::5432"],
    // No password: only this machine can reach it, and it holds test data.
    ...["-e", "POSTGRES_HOST_AUTH_METHOD=trust", "postgres:17"],
  );
  await waitUntilItAnswers();
  // The app's tables belong to an ordinary user, as row-level security never
  // stops a superuser. The rights it gets are for tests that play someone else,
  // or that make two saves wait for each other.
  const psql = ["exec", name, "psql", "-h", "127.0.0.1", "-U", "postgres"];
  docker(...psql, "-c", "CREATE ROLE owner LOGIN CREATEROLE");
  docker(...psql, "-c", "GRANT SET ON PARAMETER deadlock_timeout TO owner");
  docker(...psql, "-c", "CREATE DATABASE accountable OWNER owner");
  const address = docker("port", name, "5432/tcp");
  const tests = spawnSync("uv", ["run", "pytest", "--no-cov"], {
    cwd: `${import.meta.dirname}/..`,
    stdio: "inherit",
    env: {
      ...process.env,
      TEST_POSTGRES_URL: `postgresql+psycopg://owner@${address}/accountable`,
    },
  });
  process.exitCode = tests.status ?? 1;
} finally {
  spawnSync("docker", ["rm", "--force", "--volumes", name]);
}
