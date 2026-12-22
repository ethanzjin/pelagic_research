// Stop hook: when Claude finishes a turn with site changes, run the pre-publish check.
// If it fails, exit code 2 sends the problems back to Claude to fix, once per turn.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const git = (...args) => spawnSync("git", args, { cwd: ROOT, encoding: "utf8" }).stdout || "";

let input = {};
try { input = JSON.parse(readFileSync(0, "utf8")); } catch { /* run by hand: no input */ }
if (input.stop_hook_active) process.exit(0); // already sent back once this turn

// Only site files count: uncommitted changes, plus commits not pushed yet.
const changed = [
  ...git("status", "--porcelain", "--untracked-files=all").split("\n").map((l) => l.slice(3)),
  ...git("diff", "--name-only", "@{upstream}...HEAD").split("\n"),
].map((f) => f.trim().replace(/^"|"$/g, "")).filter(Boolean);
const isSiteFile = (f) => /^(assets|reports|tools)\//.test(f) || /^[^/]+\.(html|xml|txt)$/.test(f);
if (!changed.some(isSiteFile)) process.exit(0);

const run = spawnSync(process.execPath, [join(ROOT, "tools", "check-site.mjs")], { cwd: ROOT, encoding: "utf8" });
if (run.status === 0) process.exit(0);
console.error(`The site check failed. Fix these, or tell Ethan why they can't be fixed now:\n${run.stdout}${run.stderr}`);
process.exit(2);
