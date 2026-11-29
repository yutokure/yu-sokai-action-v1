// FM-27 ownership audit (QA contract P08), computed from the real Git difference.
//
// The audit never reports a fixed "0": it diffs the working tree against an explicit base
// commit, classifies every changed path and separates
//   fm27Owned   files the FM-27 gate owns,
//   otherPack   any other Fixed Map 200 pack / gate,
//   unexpected  everything else (a shared change nobody approved: runtime core, tools,
//               tests, schemas, docs, registry, global catalog ...).
// Any otherPack or unexpected path makes the status FAIL; it is never rounded to PASS.
// FM-27 has no user-approved shared amendment: Amendment A1 (authored spawn) is already part
// of the baseline HEAD, so every shared change here would be a violation.
//
// Base: the merge-base of HEAD and origin/main (the commit this branch forked from), or an
// explicit FM27_EVIDENCE_BASE. The method and commits are recorded in the result.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

export const FM27_OWNED = Object.freeze([
  /^art\/fixed-map-200\/fm27-dream-surreal\//,
  /^generated\/fixed-map-200\/fixed-map-200-fm27\//,
  /^reports\/fixed-map-200\/fm27\//
]);

const OTHER_PACK = [
  /^art\/fixed-map-200\/(?!fm27-dream-surreal\/)/,
  /^generated\/fixed-map-200\/(?!fixed-map-200-fm27\/)/,
  /^reports\/fixed-map-200\/(?!fm27\/)/,
  /^tools\/fixed-map-200\/fm\d+\//,
  /^tests\/fixed-map-200-fm\d+/
];
const RUNTIME_CORE = /^src\//;

function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
}

export function classifyPath(file) {
  if (FM27_OWNED.some(pattern => pattern.test(file))) return "fm27Owned";
  if (OTHER_PACK.some(pattern => pattern.test(file))) return "otherPack";
  return "unexpected";
}

export function auditOwnership({ root, base = process.env.FM27_EVIDENCE_BASE || null, baseRef = "origin/main" } = {}) {
  let baseCommit = base;
  let method;
  if (baseCommit) method = `explicit base ${baseCommit}`;
  else {
    try {
      baseCommit = git(root, "merge-base", "HEAD", baseRef);
    } catch (error) {
      throw new Error(`ownership audit needs ${baseRef} (git fetch origin main) or FM27_EVIDENCE_BASE: ${String(error.message).split("\n")[0]}`);
    }
    method = `merge-base(HEAD, ${baseRef})`;
  }
  const head = git(root, "rev-parse", "HEAD");
  const numstat = new Map();
  for (const line of git(root, "diff", "--numstat", "--no-renames", baseCommit).split("\n").filter(Boolean)) {
    const [added, deleted, ...rest] = line.split("\t");
    numstat.set(rest.join("\t"), { added: added === "-" ? null : Number(added), deleted: deleted === "-" ? null : Number(deleted) });
  }
  const status = new Map();
  for (const line of git(root, "diff", "--name-status", "--no-renames", baseCommit).split("\n").filter(Boolean)) {
    const [code, ...rest] = line.split("\t");
    status.set(rest.join("\t"), code);
  }
  for (const file of git(root, "ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean)) status.set(file, "?");
  // porcelain lines start with a two-column status; do not trim the first line
  const uncommitted = execFileSync("git", ["status", "--porcelain"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\n").filter(Boolean).map(line => line.slice(3));

  const groups = { fm27Owned: [], otherPack: [], unexpected: [] };
  for (const file of [...status.keys()].sort()) groups[classifyPath(file)].push({ path: file, change: status.get(file), ...(numstat.get(file) || {}) });
  const ok = groups.unexpected.length === 0 && groups.otherPack.length === 0;
  return {
    status: ok ? "SELF_QA_PASS" : "FAIL",
    contentScope: "FM-27",
    sharedChangesApproved: false,
    // coreChanges counts runtime-core files (src/) changed at all.
    coreChanges: groups.unexpected.filter(row => RUNTIME_CORE.test(row.path)).length,
    otherPackMutations: groups.otherPack.length,
    sharedIntegrationMutations: groups.unexpected.length,
    sharedRegistryMutations: groups.unexpected.filter(row => /registry|catalog|index/i.test(row.path)).length,
    unexpectedSharedFiles: groups.unexpected,
    otherPackFiles: groups.otherPack,
    fm27OwnedFileCount: groups.fm27Owned.length,
    fm27OwnedSummary: Object.fromEntries(FM27_OWNED.map(pattern => [pattern.source, groups.fm27Owned.filter(row => pattern.test(row.path)).length])),
    evidenceBaseCommit: baseCommit,
    evidenceBaseMethod: method,
    evidenceHeadCommit: head,
    uncommittedPathCount: uncommitted.length,
    uncommittedOutsideFm27: uncommitted.filter(file => classifyPath(file) !== "fm27Owned"),
    comparison: "git diff --name-status --numstat --no-renames <evidenceBaseCommit> (working tree) plus untracked files"
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const result = auditOwnership({ root });
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "FAIL") process.exitCode = 1;
}
