import { execFileSync } from "node:child_process";
import { cwd } from "node:process";

try {
  const topLevel = execFileSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
  }).trim();

  if (topLevel !== cwd()) {
    process.exit(0);
  }

  execFileSync("git", ["config", "core.hooksPath", ".githooks"], {
    stdio: "inherit",
  });
} catch {
  process.exit(0);
}
