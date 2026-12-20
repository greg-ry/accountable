// PreToolUse hook: refuse edits to .env files, which hold secrets. .env.example stays editable.
import { readFileSync } from "node:fs";
import process from "node:process";

const input = JSON.parse(readFileSync(0, "utf8"));
const filePath =
  input.tool_input?.file_path ?? input.tool_input?.notebook_path ?? "";
const fileName = filePath.split(/[\\/]/).pop() ?? "";

if (
  /^\.env(\..+)?$/i.test(fileName) &&
  fileName.toLowerCase() !== ".env.example"
) {
  process.stderr.write(
    `Blocked: ${fileName} holds secrets, so only the user edits it.` + "\n",
  );
  process.exit(2);
}
