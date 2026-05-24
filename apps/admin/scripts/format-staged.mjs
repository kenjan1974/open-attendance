import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const prettierBin = require.resolve("prettier/bin/prettier.cjs");

const output = execFileSync(
  "git",
  ["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"],
  { encoding: "utf8" },
);

const stagedFiles = output
  .split("\u0000")
  .filter(Boolean)
  .filter((filePath) => existsSync(filePath));

if (stagedFiles.length === 0) {
  process.exit(0);
}

execFileSync(
  process.execPath,
  [prettierBin, "--write", "--ignore-unknown", ...stagedFiles],
  {
    stdio: "inherit",
  },
);
execFileSync("git", ["add", "--", ...stagedFiles], { stdio: "inherit" });
