// PreToolUse hook for the reviewer subagent: let through only commands that read.
// shortcut: one plain command per call (no pipes or chaining), widen if reviews need it.
import { readFileSync } from "node:fs";
import process from "node:process";

const command = JSON.parse(readFileSync(0, "utf8")).tool_input?.command ?? "";
// Quoted text is literal to the shell, except $ and ` inside double quotes.
const unquoted = command.replace(/'[^']*'|"[^"$`]*"/g, "");
const words = command.replace(/['"]/g, "");

const readsOnly =
  /^(git (diff|log|show|status|grep)|ls)( |$)/.test(command) &&
  !/[;&|<>`$\n]/.test(unquoted) &&
  !/[*?[{]/.test(unquoted) && // a glob like .e* would name .env unseen
  !command.includes("\\") &&
  // git options, possibly shortened: --output writes a file, --no-index and
  // --no-exclude-standard read ignored files, -O runs a program.
  !/--ou|--no-|--op| -[a-zA-Z]*O/.test(words) &&
  !/(^| )\/|\.\.\//.test(words) && // outside the repo, git diff reads any file
  !/(^|[ /=:])\.env/.test(words);

if (!readsOnly) {
  process.stderr.write(
    "Blocked: the reviewer runs one read-only command at a time: git diff, log, show, status, grep or ls, inside the repo.\n",
  );
  process.exit(2);
}
