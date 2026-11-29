// FM-13 ownership / diff-scope audit:  node art/fixed-map-200/fm13-jrpg-fields/audit.mjs [--write]
//
// Every path that differs from the baseline commit (committed, staged, modified or untracked) must live inside this
// Gate's write set. The audit fails on any foreign path and reports the counts the Completion Contract asks for:
// ProductionCoreChangeCount, OtherPackMutationCount and the shared registry / catalog mutation counts.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPORT_DIR, ROOT, json } from "./pack.mjs";

export const BASELINE = "eae7f8a8f44060dddcd0d293f964f00838902ea5";
export const OWNED = Object.freeze([
  "art/fixed-map-200/fm13-jrpg-fields/",
  "generated/fixed-map-200/fixed-map-200-fm13/",
  "reports/fixed-map-200/fm13/",
  "tests/fixed-map-200-fm13.test.mjs"
]);
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
const lines = text => text.split("\n").map(line => line.trim()).filter(Boolean);

export function audit() {
  const committed = lines(git("diff", "--name-only", `${BASELINE}...HEAD`));
  const working = lines(git("diff", "--name-only", "HEAD"));
  const untracked = lines(git("ls-files", "--others", "--exclude-standard"));
  const changed = [...new Set([...committed, ...working, ...untracked])].sort();
  const foreign = changed.filter(file => !OWNED.some(prefix => file.startsWith(prefix)));
  const count = predicate => changed.filter(predicate).length;
  return {
    gate: "FM-13",
    baseline: BASELINE,
    head: git("rev-parse", "HEAD"),
    branch: git("branch", "--show-current"),
    ownedWriteSet: OWNED,
    changedPathCount: changed.length,
    changedByArea: Object.fromEntries(OWNED.map(prefix => [prefix, changed.filter(file => file.startsWith(prefix)).length])),
    foreignPaths: foreign,
    ProductionCoreChangeCount: count(file => /^(src|server\.mjs|sw\.|schemas|index\.html|styles\.css|package(-lock)?\.json)/.test(file)),
    OtherPackMutationCount: count(file => /^(art|generated|reports)\/fixed-map-200\//.test(file) && !OWNED.some(prefix => file.startsWith(prefix))),
    SharedRegistryMutationCount: count(file => /(registry|catalog|index)\.(json|js|mjs)$/.test(file) && !OWNED.some(prefix => file.startsWith(prefix))),
    GlobalCatalogMutationCount: count(file => /^docs\//.test(file) || /fixed-map-200\/decor-catalog\.json$/.test(file)),
    pass: foreign.length === 0
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = audit();
  console.log(json(result));
  if (process.argv.includes("--write")) { await mkdir(REPORT_DIR, { recursive: true }); await writeFile(path.join(REPORT_DIR, "ownership-audit.json"), json(result)); }
  if (!result.pass) { console.error(`FM-13 ownership audit FAILED: ${result.foreignPaths.join(", ")}`); process.exitCode = 1; }
}
