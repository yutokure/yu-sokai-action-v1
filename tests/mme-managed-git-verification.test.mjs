// P2-05: the official distribution path must fail closed unless the managed
// configuration/manifest Git comparison actually succeeds. Only an explicitly
// flagged, isolated test fixture root may skip that comparison.
//
// The six modes are distinguished here:
//   * Git comparison success           -> verified:true, mode:"committed"
//   * Git comparison unavailable/failed -> official path throws (reason kept)
//   * commit vs worktree mismatch       -> official path throws
//   * pinned pin mismatch               -> authentication throws (never weakened)
//   * isolated fixture environment      -> explicit fixture mode only
//   * official distribution environment -> the repository itself verifies
import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import {
  MANAGED_CONFIG_PATH,
  authenticateManagedPackageSet,
  restoreBundledManagedPackages,
  verifyCommittedManagedInputs
} from "../tools/mme-g16/restore-bundled-packages.mjs";
import { managedRuntimeFixture } from "./mme-bundled-runtime-fixtures.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const execute = promisify(execFile);

const gitAvailable = await execute("git", ["--version"]).then(() => true, () => false);

async function git(root, args) {
  await execute("git", args, { cwd: root, maxBuffer: 8 * 1024 * 1024 });
}

// A real temporary Git repository around the managed distribution fixture, so
// the official comparison can be exercised without touching the checkout.
async function commitManagedFixture(fixture) {
  await git(fixture.root, ["init", "-q"]);
  await git(fixture.root, ["-c", "core.autocrlf=false", "add", MANAGED_CONFIG_PATH, "distribution/mme/manifest.json"]);
  await git(fixture.root, ["-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture", "commit", "-q", "-m", "fixture"]);
}

test("P2-05 the official repository distribution is Git-verified", { skip: !gitAvailable && "git is unavailable" }, async () => {
  const contract = await authenticateManagedPackageSet({ root: ROOT });
  assert.equal(contract.fixtureMode, false);
  assert.equal(contract.committedGitVerification.verified, true);
  assert.match(contract.committedGitVerification.configSha256, /^[a-f0-9]{64}$/u);
  assert.match(contract.committedGitVerification.manifestSha256, /^[a-f0-9]{64}$/u);
  assert.equal(contract.restorable.length, 28);
});

test("P2-05 a committed fixture passes the official comparison and a worktree edit fails closed", { skip: !gitAvailable && "git is unavailable" }, async t => {
  const fixture = await managedRuntimeFixture(t);
  const configFile = path.join(fixture.root, ...MANAGED_CONFIG_PATH.split("/"));
  const manifestFile = path.join(fixture.root, "distribution", "mme", "manifest.json");
  const originalConfig = await readFile(configFile);
  await commitManagedFixture(fixture);

  // Git comparison success on an isolated clone (official default mode).
  const contract = await authenticateManagedPackageSet({ root: fixture.root });
  assert.equal(contract.committedGitVerification.verified, true, "an unchanged committed tree must verify");

  // Commit vs worktree mismatch: the shipped configuration differs from HEAD.
  await writeFile(configFile, Buffer.concat([originalConfig, Buffer.from("\n")]));
  await assert.rejects(() => authenticateManagedPackageSet({ root: fixture.root }),
    /configuration differs from the committed authentic file/u);
  await writeFile(configFile, originalConfig);
  await authenticateManagedPackageSet({ root: fixture.root });

  // The manifest half of the same comparison is exercised directly (the pin
  // check fires first for a real worktree edit, so inject the committed bytes).
  const manifestBytes = await readFile(manifestFile);
  await assert.rejects(() => verifyCommittedManagedInputs({
    root: fixture.root, configBytes: originalConfig, manifestBytes, config: JSON.parse(originalConfig.toString("utf8")),
    manifest: JSON.parse(manifestBytes.toString("utf8")),
    gitShow: async (root, relative) => relative === MANAGED_CONFIG_PATH
      ? { bytes: originalConfig, reason: null, detail: null }
      : { bytes: Buffer.concat([manifestBytes, Buffer.from(" ")]), reason: null, detail: null }
  }), /manifest differs from the committed authentic file/u);
});

test("P2-05 an inaccessible Git is reported and the official path fails closed", async t => {
  const fixture = await managedRuntimeFixture(t);
  // The fixture root is not a Git repository: the real command cannot produce
  // committed bytes, and the official path must not treat that as verified.
  await assert.rejects(() => authenticateManagedPackageSet({ root: fixture.root }),
    /Git verification is required for the official distribution path[\s\S]*(git-command-failed|git-unavailable)/u);

  // Direct verifier contract: a missing git binary and a failed git command are
  // both reported, never silently promoted to verified.
  const configBytes = await readFile(path.join(fixture.root, ...MANAGED_CONFIG_PATH.split("/")));
  const manifestBytes = await readFile(path.join(fixture.root, "distribution", "mme", "manifest.json"));
  const config = JSON.parse(configBytes.toString("utf8"));
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  const binaryMissing = await verifyCommittedManagedInputs({
    root: fixture.root, configBytes, manifestBytes, config, manifest,
    gitShow: async () => ({ bytes: null, reason: "git-unavailable", detail: "spawn git ENOENT" })
  });
  assert.deepEqual(binaryMissing, { verified: false, reason: "git-unavailable", detail: "spawn git ENOENT" });
  const commandFailed = await verifyCommittedManagedInputs({
    root: fixture.root, configBytes, manifestBytes, config, manifest,
    gitShow: async (root, relative) => relative === MANAGED_CONFIG_PATH
      ? { bytes: configBytes, reason: null, detail: null }
      : { bytes: null, reason: "git-command-failed", detail: "fatal: not a git repository" }
  });
  assert.equal(commandFailed.verified, false);
  assert.equal(commandFailed.reason, "git-command-failed");
});

test("P2-05 the isolated fixture environment is explicit, recorded, and never available at the repository root", async t => {
  const fixture = await managedRuntimeFixture(t);
  const contract = await authenticateManagedPackageSet({ root: fixture.root, fixture: true });
  assert.equal(contract.fixtureMode, true);
  assert.equal(contract.committedGitVerification.verified, false);
  assert.equal(contract.committedGitVerification.reason, "isolated-fixture");

  const report = await restoreBundledManagedPackages({
    root: fixture.root, fixture: true, enforceManagedShape: false
  });
  assert.equal(report.fixtureMode, true);
  assert.equal(report.committedConfigurationVerified, false);
  assert.deepEqual(report.gitVerification, { mode: "isolated-fixture", verified: false, reason: "isolated-fixture" });
  assert.equal(report.restoredCount, 1);

  // The same valid fixture fails in the official default mode.
  await assert.rejects(() => restoreBundledManagedPackages({
    root: fixture.root, enforceManagedShape: false
  }), /Git verification is required|differs from the committed authentic file/u);

  // The fixture flag can never be enabled for the repository or a path inside it.
  await assert.rejects(() => authenticateManagedPackageSet({ root: ROOT, fixture: true }),
    /isolated root outside the repository/u);
  await assert.rejects(() => authenticateManagedPackageSet({ root: path.join(ROOT, "work"), fixture: true }),
    /isolated root outside the repository/u);
});

test("P2-05 the official prepare-tauri-build restore step does not enable the fixture route", async t => {
  const fixture = await managedRuntimeFixture(t);
  const { bundledPackageBuildSteps } = await import("../tools/prepare-tauri-build.mjs");
  const step = bundledPackageBuildSteps({ root: fixture.root, log: () => {} })
    .find(([name]) => /managed MME/u.test(name));
  assert.ok(step, "the canonical build sequence must contain the managed restore step");
  // The fixture root has no Git and its managed set is not the official 28
  // packages. The official step must fail on the Git requirement; if it ever
  // passed the fixture flag, it would instead fail on the managed shape.
  await assert.rejects(() => step[1](), /Git verification is required|differs from the committed authentic file/u);
});

test("P2-05 a pinned package hash mismatch is still rejected in fixture mode", async t => {
  const fixture = await managedRuntimeFixture(t);
  const configFile = path.join(fixture.root, ...MANAGED_CONFIG_PATH.split("/"));
  const config = JSON.parse(await readFile(configFile, "utf8"));
  config.packages[0].sha256 = "d".repeat(64);
  await writeFile(configFile, JSON.stringify(config, null, 2) + "\n");
  await assert.rejects(() => authenticateManagedPackageSet({ root: fixture.root, fixture: true }),
    /pin differs from the release index|Manifest expanded sha256 differs/u);
});
