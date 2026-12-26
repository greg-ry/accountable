// Stop hook: run the quick checks and send a failure back to Claude once, then let it stop.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { stripVTControlCharacters } from "node:util";

const input = JSON.parse(readFileSync(0, "utf8"));
if (input.stop_hook_active) process.exit(0); // already sent back once: don't loop

const result = spawnSync("npm", ["run", "check:quick"], {
  encoding: "utf8",
  shell: true,
  // The shell may have moved to another folder.
  cwd: join(import.meta.dirname, "../.."),
});
if (result.status === 0) process.exit(0);

const output = stripVTControlCharacters(result.stdout + result.stderr);
process.stderr.write(
  `npm run check:quick failed. Fix this, then stop:\n${output.split("\n").slice(-60).join("\n")}` +
    "\n",
);
process.exit(2);
