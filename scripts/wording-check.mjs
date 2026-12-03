// Scans UI and user-facing library source for words banned by .kiro/steering/legal-tone.md.
// Exits 1 with file:line for each hit. No dependencies.
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/app", "src/components", "src/lib"];
const BANNED = [
  /\bproves?\b/i,
  /\bdetects?\b/i,
  /\bdiagnos(e|es|is)\b/i,
  /\bguaranteed?\b/i,
  /100% accurate/i,
  /\byour fault\b/i,
  /\btheir fault\b/i,
];
const hits = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "__tests__") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|mdx?)$/.test(name)) scan(p);
  }
}

function scan(file) {
  readFileSync(file, "utf8")
    .split(/\r?\n/)
    .forEach((line, i) => {
      if (line.includes("wording-check: allow")) return;
      for (const re of BANNED) if (re.test(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
    });
}

for (const root of ROOTS) if (existsSync(root)) walk(root);

if (hits.length) {
  console.error("Banned wording found (see .kiro/steering/legal-tone.md):\n" + hits.join("\n"));
  process.exit(1);
}
console.log("wording-check ok");
