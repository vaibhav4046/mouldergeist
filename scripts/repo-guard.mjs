// Fails if the repo breaks a hackathon rule or leaks a secrets file.
// Run by the kiro-folder-guard hook and in CI. Works on Windows, macOS and Linux.
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const problems = [];

if (!existsSync(".kiro")) problems.push(".kiro folder is missing");
if (!existsSync("LICENSE")) problems.push("LICENSE file is missing");

if (existsSync(".gitignore")) {
  const lines = readFileSync(".gitignore", "utf8").split(/\r?\n/).map((l) => l.trim());
  const bad = lines.filter((l) => /^\/?\.kiro(\/|$)/.test(l));
  if (bad.length) problems.push(`.gitignore ignores .kiro: ${bad.join(", ")}`);
}

const quiet = { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] };
try {
  execSync("git rev-parse --is-inside-work-tree", quiet);
  const ignored = execSync("git check-ignore -q .kiro && echo yes || echo no", {
    ...quiet,
    shell: true,
  }).trim();
  if (ignored === "yes") problems.push("git treats .kiro as ignored");
  const staged = execSync("git diff --cached --name-only", quiet)
    .split(/\r?\n/)
    .filter(Boolean);
  const envFiles = staged.filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !f.endsWith(".env.example"));
  if (envFiles.length) problems.push(`env file staged for commit: ${envFiles.join(", ")}`);
} catch {
  // Not a git repo yet; the file checks above still apply.
}

if (problems.length) {
  console.error("repo-guard failed:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log("repo-guard ok");
