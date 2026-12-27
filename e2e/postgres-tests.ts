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
  const address = docker("port", name, "5432/tcp");
  const tests = spawnSync("uv", ["run", "pytest", "--no-cov"], {
    cwd: `${import.meta.dirname}/..`,
    stdio: "inherit",
    env: {
      ...process.env,
      TEST_POSTGRES_URL: `postgresql+psycopg://postgres@${address}/postgres`,
    },
  });
  process.exitCode = tests.status ?? 1;
} finally {
  spawnSync("docker", ["rm", "--force", "--volumes", name]);
}
