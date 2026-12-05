// DSR-01/02 (Issue #2): managed MME distribution completeness.
//
// The v1.0 Tauri release bundled 40 MODs and no MME because the canonical
// package build cleans dist/mega-mega-expansion and never restored the managed
// packages. These tests pin the v1.1 contract:
//
//  1. an expectation set that is independent of the generated catalog (the 68
//     current IDs = the v1.0 bundled 40 + the 28 managed MME packages, plus the
//     14 restore-only Fantasy Realms predecessors) is compared with
//     assets/bundled-mods-index.json in BOTH directions, including
//     id/version/sha256, duplicate ids and restore-only policy mistakes;
//  2. the managed restore authenticates the pinned originals (gzip sha256 ->
//     expanded bytes -> expanded sha256), restores only the non-host packages
//     into the owned dist directory, and never calls
//     prepareManagedDistribution();
//  3. the four managed packages that are also bundled are compared with the
//     bundled builder output and are never overwritten on a difference;
//  4. corrupt originals, tampered configs/manifests and generation changes fail
//     closed instead of shipping unverified packages;
//  5. the browser bundled runtime still distinguishes "cache present / dist
//     missing" from "dist present / cache missing" and a failed rebuild.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import {
  HOST_PACKAGE_DIST_PATHS,
  MANAGED_RESTORE_PACKAGE_COUNT,
  authenticateManagedPackageSet,
  compareBundledCatalogToExpectation,
  restoreBundledManagedPackages
} from "../tools/mme-g16/restore-bundled-packages.mjs";
import { BUNDLED_DIST_OUTPUT_DIRS, bundledPackageBuildSteps } from "../tools/prepare-tauri-build.mjs";
import { HOST_PACKAGES } from "../tools/mega-mega-expansion/g-gate-runtime.mjs";
import { prepareBrowserBundledRuntime } from "../tools/browser-bundled-runtime.mjs";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { expandYuActionModArchive, storedZip } from "./mod3-test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const INDEX_PATH = path.join(ROOT, "assets", "bundled-mods-index.json");
const MANAGED_CONFIG_PATH = path.join(ROOT, "tools", "mme-g16", "distribution.v1.json");

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const jsonBytes = value => Buffer.from(JSON.stringify(value, null, 2) + "\n");
const gzip = bytes => zlib.gzipSync(bytes);

// 68 current bundled IDs: the v1.0 bundled 40 + the 28 managed MME packages.
const EXPECTED_ACTIVE = [
  { id: "core-visual-showcase", version: "1.0.0", sha256: "edfbbe799cb8d2e928061dc3f310cf906baf05401baaeff8dc3a149856fceb27" },
  { id: "fantasy-arcane", version: "1.2.0", sha256: "f7c0927ea6c532a6d9fe1c6deaa5bad364f126684e35c72c2849cdb059706402" },
  { id: "fantasy-celestial", version: "1.2.0", sha256: "ac9980e9a64597439b4db7f7c77e4a2d2c3fd9a79cc972cd1f9472ba1743a613" },
  { id: "fantasy-crown", version: "1.2.0", sha256: "5d683dfbdec901a8a5c1ec9f5f889b57fc2749577b7803e07696f74c04d505a7" },
  { id: "fantasy-deepforge", version: "1.2.0", sha256: "930e528c16b2f167d942dc8cdbf55585379b4543c3d831aee68e53d471bc53c0" },
  { id: "fantasy-frost", version: "1.2.0", sha256: "b8a42a85afe90b2e0a5c6a2072d2c6b42b02f018952a136fc2538875fb234943" },
  { id: "fantasy-infernal", version: "1.2.0", sha256: "d66d85c2bfabb35a6442ff532ec2488d2889bc8d7a839cb0139ad8bf7be30510" },
  { id: "fantasy-jade", version: "1.2.0", sha256: "5b9a7b3b8989b7fc3e4e2244faaaf251cdaa3ba576880f266484d50c2102e768" },
  { id: "fantasy-realms-core", version: "1.1.0", sha256: "11eeaf89ee80bcd92e62e0899fc0c70300bddb8a9489bd855304a81bb3a706d7" },
  { id: "fantasy-realms-golden-recipes", version: "1.2.0", sha256: "c6b591be6df915d95c2fbb973022b8d33e29923760e58a85d4dbb1e72ddf2892" },
  { id: "fantasy-realms-worldgen-compositions", version: "1.1.0", sha256: "21b1f3b80ecafc9d644ab3145f15b103af09d3bb6693e90731f00653c4fcb067" },
  { id: "fantasy-ruins", version: "1.2.0", sha256: "bfa7d54fb34743ea7a7198e9ae14f7ec9023a83389494b748c43413a6e3a1c65" },
  { id: "fantasy-shadow", version: "1.2.0", sha256: "4e1f559669ea3d6c15ee58ca3b450504b2a4e9b3e8f7984a4dd50322fe6ab2bd" },
  { id: "fantasy-sunlands", version: "1.2.0", sha256: "7a59e7401065e33bc4442f699fcd671f330e4992e18d57353a39aa0179cc93a1" },
  { id: "fantasy-sylvan", version: "1.2.0", sha256: "c84445f81804ef64f4e78ba9cd752d081f8cfe13bc43b363f35cc07ef7d5c1ff" },
  { id: "fantasy-tidemire", version: "1.2.0", sha256: "c9da3e8fbeae9c0097d9d56058be4f0a3cbfe6165a6b4e4048c2afc8d38411a6" },
  { id: "fixed-map-200-fm10", version: "1.0.0", sha256: "256487747b3403b212e32f6052d218c8019427ecb046ef4b626a38844cfa7b84" },
  { id: "fixed-map-200-fm11", version: "1.0.0", sha256: "e99aa386bd452bfc763e0607d37f9df3ef85c1657be4333df8e7fdc57d50fbb2" },
  { id: "fixed-map-200-fm12", version: "1.0.0", sha256: "439a5cef93fd599ea3a2b4236381414d4a8468cf971d9777d29956d6a11c8bad" },
  { id: "fixed-map-200-fm13", version: "1.0.0", sha256: "8575e0ed1f7c9915162a0fc8ce76625a80e6ced432d3eabcf552d624b967b889" },
  { id: "fixed-map-200-fm14", version: "1.0.0", sha256: "04134afb6e530773deed3cde915e0c39d8fba0e33b41b91d181200913534798d" },
  { id: "fixed-map-200-fm15", version: "1.0.0", sha256: "26af19c0e7d05c46e3f751215c274c2df8103425edc59c15b8e5e3bb22544a7f" },
  { id: "fixed-map-200-fm16", version: "1.0.0", sha256: "f8399aaa3a0655b15293db32e758eec167c0ce2f00ba7e6364f37191d06a5cf9" },
  { id: "fixed-map-200-fm17", version: "1.0.0", sha256: "f5f61025e230c150b5c8840a70205c924ee2f91515ce3ab1299e98047838c318" },
  { id: "fixed-map-200-fm18", version: "0.1.0", sha256: "77ad780e1fee553c5748e3eae0e7942fe74c945a917bddbbff7f8cd891c5b305" },
  { id: "fixed-map-200-fm19", version: "0.1.0", sha256: "6c056b5d5da117840ef891ce361f1314710950dfcc38312b1d2d2199598d2570" },
  { id: "fixed-map-200-fm20", version: "0.1.0", sha256: "5aa2bef0c70185518dc927e3fff602305b5e8c6da945d8f51e5b9ad1558fc8c3" },
  { id: "fixed-map-200-fm21", version: "1.0.0", sha256: "0169cfd8426d8dbe43ca31472ea5a1ea182548b98181457dd62e9e2cc5a8d7e9" },
  { id: "fixed-map-200-fm22", version: "1.0.0", sha256: "0d6b071b1601ded6065ae6d5dd722e34b48742238d0ffff3cda4a91156f05388" },
  { id: "fixed-map-200-fm23", version: "1.0.0", sha256: "5cd03c0ef960713c64eeeb68f7b0593b1ee176d7d21f256fd4758eb18c64e9c9" },
  { id: "fixed-map-200-fm24", version: "0.9.0", sha256: "9ecae0c08367770bf59c62b3e101270acbe362c41f51cc8625e575554c619841" },
  { id: "fixed-map-200-fm25", version: "1.0.0", sha256: "95971826bba30a4121abb52ed6bff30739dc4fad9c245cb70648a541e37ffe11" },
  { id: "fixed-map-200-fm26", version: "1.0.0", sha256: "956d34356677f810791a5f1ba53760889d71acefa786bca8b4bb459f79f2e435" },
  { id: "fixed-map-200-fm27", version: "1.0.0", sha256: "25a5054ac7804b1d4d38f78d1026346cf6f76acf5ee1ef1b3f659581efe50eed" },
  { id: "fixed-map-200-fm28", version: "1.0.0", sha256: "0e236b66ab9bf75033127b479070102025cbe5ddc73ca52e459e66a0d6045835" },
  { id: "fixed-map-200-fm29", version: "1.0.0", sha256: "7e550348991752388d6ae5541334b4a994bc771b5490dc31427c824505495986" },
  { id: "mega-mega-expansion-core", version: "1.210.0", sha256: "101b0570392b04a47910305d08d18bb70be59012bbbd7be81f30355867a14b13" },
  { id: "mega-mega-expansion-t01", version: "11.14.1", sha256: "6b562c34cf31bdd3eaf0c93f2e8dbaf110871837d7736f9f929e8567884f5e50" },
  { id: "mega-mega-expansion-t02", version: "0.1.0", sha256: "c0272f5986d557a2429f3e7393688ed6074abfc4ebdbe6f76c12b273ed0fe7a1" },
  { id: "mega-mega-expansion-t03", version: "0.1.0", sha256: "e43a4905b6f35a378af2ec899738bc4e98e7ebc2eaf6d3fab7517a68cc3d5873" },
  { id: "mega-mega-expansion-t04", version: "0.4.0", sha256: "96ab8473f3035cce4b90ca41e5c9059cbde4c5dd85ea30e7a1c240089c531a14" },
  { id: "mega-mega-expansion-t05", version: "0.3.0", sha256: "7250c3cced5676aa477663a446066636fecc8fa88f7903d449f0bf6677c974c8" },
  { id: "mega-mega-expansion-t06", version: "0.16.0", sha256: "f18a39ba488a5811d5cdb029df12012ce22386cb356cd08fe5c12b3bfabed6c6" },
  { id: "mega-mega-expansion-t07", version: "0.6.0", sha256: "e9495fb1bf09cce86b1978acc8903e24e0c72a8ce31fd3c3585ce9c57de12b2d" },
  { id: "mega-mega-expansion-t08", version: "0.7.0", sha256: "4281d8ac285cc5404e551332679b28c7031e392eccf4e57eb43502b4d801c16e" },
  { id: "mega-mega-expansion-t09", version: "0.7.0", sha256: "7116a124e1cb0cbca7aece343c0a6674e1fc49ea8028c790f7b23d026df0d2f9" },
  { id: "mega-mega-expansion-t10", version: "0.6.0", sha256: "18af5dbe76fdc7e1078076bf4d0656df023c30841a14bcfd43f1632010cae6ab" },
  { id: "mega-mega-expansion-t11", version: "0.1.6", sha256: "d6df31804e9babcb9eb2f3b531902de9110012d2d6299607a20b72194d586b95" },
  { id: "mega-mega-expansion-t12", version: "0.2.0", sha256: "191070871ee5b08f46c42ff2dd78fc1ada584040cdb33cf9b972ef67bca3ed38" },
  { id: "mega-mega-expansion-t13", version: "0.1.11", sha256: "8a696bc803126e9b25c961aae54be35125eae128f85904a4d4a490d3e149e4aa" },
  { id: "mega-mega-expansion-t14", version: "0.6.2", sha256: "2258e6b32fe3887b3859cdcb98a93853fdfc7ea245dfaa9ea0e64a846fd6a79b" },
  { id: "mega-mega-expansion-t15", version: "0.2.2", sha256: "1242586b066202e9e669d0ad106bfb2f6d5511dcb2a6c9ddcc323578b2de3bcb" },
  { id: "mega-mega-expansion-t16", version: "0.6.2", sha256: "85ca5ec22cdedd4887d52833e04e119629f5ebb4bc531ef9a5e34fad67105105" },
  { id: "mega-mega-expansion-t17", version: "0.14.0", sha256: "e1875e7f79bddb671e7989c30c895ce6096ce93065175463c1d8e345658b9f68" },
  { id: "mega-mega-expansion-t18", version: "0.6.0", sha256: "28b1aacbd747bc942478a20070162e86ec0f6b9ac19c3368578d3339e2eeb318" },
  { id: "mega-mega-expansion-t19", version: "0.6.0", sha256: "03cae0a0cf9ae726a06cdb3ef7806cf433cf976ba7555a34d09786ea44d300be" },
  { id: "mega-mega-expansion-t20", version: "0.6.4", sha256: "6dcbdbfc7acba1b88bd2767f90256e69a056418e675c64c40f5c11768195aa3b" },
  { id: "mega-mega-expansion-t21", version: "0.6.0", sha256: "343d4e8bb34f048889c7f09e48c31a7421b3a1b2cd35ba1a5fa4fd4a29619259" },
  { id: "mega-mega-expansion-t22", version: "0.6.0", sha256: "b34f42ff146ab57515cc138e6050cd53b1de2e311688b0b9ea5324e2c38e4518" },
  { id: "mega-mega-expansion-t23", version: "0.7.0", sha256: "197884e7f545b0b7043c0554e837b446c2894d07be6a0f7880397407590d33ba" },
  { id: "mega-mega-expansion-t24", version: "0.2.6", sha256: "c22e9d9940fed9323bc8b25abc47bf2bf9c0cd4822dc25d53a5e6e1e3da186d6" },
  { id: "mme-g14-w06-coast-v2", version: "1.0.0", sha256: "fe3942ce7d741f05d9aa5a232a0773a124b3af8cf87454b1917c7ccd32962183" },
  { id: "mme-g20-w04-source-v1", version: "1.0.0", sha256: "e994dd509b869976e500877d72ec5a486ab6f3d652b10ca6e3afc366dd185c75" },
  { id: "mme-g20-w06-geography-v1", version: "1.1.0", sha256: "3d0f9421448249ac906b95915307cb2d7e3a4f1524c78648de02a7378124c14b" },
  { id: "worldgen-biomes", version: "0.3.0", sha256: "0268d86aa4b30b84e52d9cd13cbee83b9de9fc6be3163a3946403e58d58464d2" },
  { id: "worldgen-research-algorithms", version: "1.0.0", sha256: "078665d6bffa84a35b075a9f809ad55041be79f2d13a07f2f0d15d61176f9855" },
  { id: "worldgen45-showcase", version: "1.0.0", sha256: "4992472ad7f167ecfc8b6fdee6324c45d34f989aafc2e0782f9c41e8a6f33152" },
  { id: "yu-standard-tiles", version: "1.1.0", sha256: "aa6a5c76c6c639c593db04cbbccdc703feea556390f0f62ad9a709be0e59a899" }
];

// 14 restore-only Fantasy Realms predecessors (published 1.1.0 archives).
const EXPECTED_RESTORE_ONLY = [
  { id: "fantasy-arcane", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-arcane-1.1.0.yuactionmod", sha256: "7e8b10fcb7d5e2c0fcbfb3e09defb62719c363d191446d321d2d25a738947bbf" },
  { id: "fantasy-celestial", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-celestial-1.1.0.yuactionmod", sha256: "e309b2aac981230c53d4cb4a2b791f91a11280c3ff8bb102b008b5cb94a81a0e" },
  { id: "fantasy-crown", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-crown-1.1.0.yuactionmod", sha256: "08cf4d91e97a1a5c988b5be9e0f3e129a2088bfb003ffba96bac56f3ce269a14" },
  { id: "fantasy-deepforge", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-deepforge-1.1.0.yuactionmod", sha256: "741590214beae338490a38e1fa6d8198e34015d7fd41e2f6071a2d6382cd43d1" },
  { id: "fantasy-frost", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-frost-1.1.0.yuactionmod", sha256: "53cd6f375795f00c11eff465631454edb207357537902a9886a424b66739eba3" },
  { id: "fantasy-infernal", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-infernal-1.1.0.yuactionmod", sha256: "26c62144e09114100aabbfb80dbc355e920882e5e9aa4ef53580284450a6bfe0" },
  { id: "fantasy-jade", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-jade-1.1.0.yuactionmod", sha256: "8df3d78da563379393c31f45d89fd21a5b636069389b9f4d6ce48375be640722" },
  { id: "fantasy-realms-golden-recipes", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-realms-golden-recipes-1.1.0.yuactionmod", sha256: "7c00af1ec389aacca47b09a24ac974bcfeb4915cd6b3ce1e686a8ff6faa8fe8e" },
  { id: "fantasy-realms-worldgen-compositions", version: "1.0.0", file: "dist/fantasy-realms/compatibility/fantasy-realms-worldgen-compositions-1.0.0.yuactionmod", sha256: "80ab7a7a62932d5df383a7ba725046d4cbff82a419029a74fbf1d94c72c068cb" },
  { id: "fantasy-ruins", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-ruins-1.1.0.yuactionmod", sha256: "abc7baa3c63b776ab71be79427f16238a85227a85d12ea88fe9817c0cffc236e" },
  { id: "fantasy-shadow", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-shadow-1.1.0.yuactionmod", sha256: "3f961e0e89fe0c1cab829b99c0f11f64782f5daaa47995d903b5077f6203ea19" },
  { id: "fantasy-sunlands", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-sunlands-1.1.0.yuactionmod", sha256: "7d50ecd60c2d2930ac36eb5e39838a48b092ff8e12167917e3a5cac73c7bd334" },
  { id: "fantasy-sylvan", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-sylvan-1.1.0.yuactionmod", sha256: "2a2869e3bd6774e4403501660b0734cac757d29b01cd0945a966efec493ffc6a" },
  { id: "fantasy-tidemire", version: "1.1.0", file: "dist/fantasy-realms/compatibility/fantasy-tidemire-1.1.0.yuactionmod", sha256: "22a33863e6b0cd602da6e759e522e2f6f260792302b8714472d37131ce66c656" }
];

const EXPECTATION = { active: EXPECTED_ACTIVE, restoreOnly: EXPECTED_RESTORE_ONLY };

function packFixtureEntry(row) {
  return {
    id: row.id, version: row.version, key: row.id + "@" + row.version,
    file: "dist/mega-mega-expansion/" + row.id + "-" + row.version + ".yuactionmod",
    bytes: 10, sha256: row.sha256, integrity: row.sha256, mediaProfile: "normal",
    resourceRoot: "bundled-mods/" + row.id + "/" + row.version,
    manifestPath: "bundled-mods/" + row.id + "/" + row.version + "/manifest.json",
    defaultEnabled: true, source: "bundled", dependencies: [], warnings: []
  };
}

function synthesizedIndex() {
  const active = [
    { id: "alpha", version: "1.0.0", sha256: sha256("alpha") },
    { id: "beta", version: "2.0.0", sha256: sha256("beta") }
  ];
  const restoreOnly = [
    { id: "alpha", version: "0.9.0", file: "dist/alpha/alpha-0.9.0.yuactionmod", sha256: sha256("alpha-old") }
  ];
  const index = {
    schemaVersion: 1,
    packs: [
      ...active.map(packFixtureEntry),
      { ...packFixtureEntry(restoreOnly[0]), file: restoreOnly[0].file, defaultEnabled: false, restoreOnly: true }
    ]
  };
  return { index, expectation: { active, restoreOnly } };
}

test("DSR-01 the independent expectation comparison detects every catalog defect", async () => {
  const { index, expectation } = synthesizedIndex();
  const clean = compareBundledCatalogToExpectation(index, expectation);
  assert.equal(clean.ok, true, clean.errors.join("\n"));
  assert.deepEqual(clean.counts, { active: 2, restoreOnly: 1, expectedActive: 2, expectedRestoreOnly: 1 });

  const missing = structuredClone(index);
  missing.packs = missing.packs.filter(pack => pack.id !== "beta");
  const missingResult = compareBundledCatalogToExpectation(missing, expectation);
  assert.equal(missingResult.ok, false);
  assert.ok(missingResult.errors.some(error => /active pack missing from catalog: beta@2\.0\.0/u.test(error)), missingResult.errors.join("\n"));

  const extra = structuredClone(index);
  extra.packs.push(packFixtureEntry({ id: "gamma", version: "1.0.0", sha256: sha256("gamma") }));
  assert.ok(compareBundledCatalogToExpectation(extra, expectation).errors.some(error => /unexpected active pack in catalog: gamma@1\.0\.0/u.test(error)));

  const wrongVersion = structuredClone(index);
  wrongVersion.packs.find(pack => pack.id === "beta").version = "2.1.0";
  wrongVersion.packs.find(pack => pack.id === "beta").key = "beta@2.1.0";
  assert.ok(compareBundledCatalogToExpectation(wrongVersion, expectation).errors.some(error => /active pack version differs: beta/u.test(error)));

  const wrongHash = structuredClone(index);
  wrongHash.packs.find(pack => pack.id === "beta").sha256 = sha256("tampered");
  assert.ok(compareBundledCatalogToExpectation(wrongHash, expectation).errors.some(error => /active pack sha256 differs: beta@2\.0\.0/u.test(error)));

  const duplicate = structuredClone(index);
  duplicate.packs.push(packFixtureEntry({ id: "beta", version: "2.0.0", sha256: sha256("beta") }));
  assert.ok(compareBundledCatalogToExpectation(duplicate, expectation).errors.some(error => /duplicate active pack id/u.test(error)));

  const missingRestore = structuredClone(index);
  missingRestore.packs = missingRestore.packs.filter(pack => !pack.restoreOnly);
  assert.ok(compareBundledCatalogToExpectation(missingRestore, expectation).errors.some(error => /restore-only pack missing from catalog: alpha@0\.9\.0/u.test(error)));

  const unexpectedRestore = structuredClone(index);
  unexpectedRestore.packs.push({ ...packFixtureEntry({ id: "delta", version: "0.1.0", sha256: sha256("delta") }), restoreOnly: true, defaultEnabled: false });
  assert.ok(compareBundledCatalogToExpectation(unexpectedRestore, expectation).errors.some(error => /unexpected restore-only pack/u.test(error)));

  const restoreDrift = structuredClone(index);
  restoreDrift.packs.find(pack => pack.restoreOnly).sha256 = sha256("drift");
  assert.ok(compareBundledCatalogToExpectation(restoreDrift, expectation).errors.some(error => /restore-only pack sha256 differs/u.test(error)));

  const restoreEnabled = structuredClone(index);
  restoreEnabled.packs.find(pack => pack.restoreOnly).defaultEnabled = true;
  assert.ok(compareBundledCatalogToExpectation(restoreEnabled, expectation).errors.some(error => /inconsistent default\/restore-only policy|must not be default enabled/u.test(error)));

  const malformed = structuredClone(index);
  malformed.packs[0].bytes = 0;
  assert.ok(compareBundledCatalogToExpectation(malformed, expectation).errors.some(error => /bytes are invalid/u.test(error)));
});

test("DSR-01 the canonical catalog matches the independent 68 + 14 expectation", async () => {
  const index = JSON.parse(await readFile(INDEX_PATH, "utf8"));
  const result = compareBundledCatalogToExpectation(index, EXPECTATION);
  assert.equal(result.ok, true, result.errors.join("\n"));
  assert.deepEqual(result.counts, { active: 68, restoreOnly: 14, expectedActive: 68, expectedRestoreOnly: 14 });

  // The managed distribution pins are the other authority: every managed
  // package must appear in the bundled catalog with the pinned sha256, and the
  // 28 restored packages must come from the owned restore directory while the
  // four host duplicates keep their bundled builder file.
  const config = JSON.parse(await readFile(MANAGED_CONFIG_PATH, "utf8"));
  assert.equal(config.packages.length, 32, "managed distribution must pin 32 packages");
  const byId = new Map(index.packs.filter(pack => pack.defaultEnabled).map(pack => [pack.id, pack]));
  const restored = [];
  const host = [];
  for (const pin of config.packages) {
    const entry = byId.get(pin.id);
    assert.ok(entry, "managed package missing from the bundled catalog: " + pin.id);
    assert.equal(entry.sha256, pin.sha256, "managed pin differs from the bundled catalog: " + pin.id);
    if (entry.file.startsWith("dist/mega-mega-expansion/")) restored.push(pin.id);
    else host.push(pin.id);
  }
  assert.equal(restored.length, MANAGED_RESTORE_PACKAGE_COUNT, "restored MME package count");
  assert.deepEqual(host.sort(), ["worldgen-biomes", "worldgen-research-algorithms", "worldgen45-showcase", "yu-standard-tiles"]);
  assert.equal(restored.includes("mega-mega-expansion-core"), true);
  for (let category = 1; category <= 24; category += 1) {
    assert.equal(restored.includes("mega-mega-expansion-t" + String(category).padStart(2, "0")), true, "T" + category);
  }
});

test("DSR-01 the canonical package sequence cleans, builds, then restores the managed MME packages", async () => {
  assert.ok(BUNDLED_DIST_OUTPUT_DIRS.includes("mega-mega-expansion"), "the owned output list must include the MME directory");
  assert.deepEqual([...HOST_PACKAGE_DIST_PATHS], [...HOST_PACKAGES], "the mirror of HOST_PACKAGES drifted");
  const steps = bundledPackageBuildSteps({ log: () => {} });
  assert.equal(steps.length, 8);
  assert.equal(steps.at(-1)[0], "managed MME packages (authenticated restore)");
  assert.equal(steps.filter(([name]) => /managed MME/u.test(name)).length, 1);
});

// ---------------------------------------------------------------------------
// Lightweight managed-restore fixtures (no real 350MB pack is read).
// ---------------------------------------------------------------------------

function minimalPackManifest(id, version) {
  return { api: "3.0", kind: "map-visual", id, name: id, version, author: "Test" };
}

async function makePackage(name, manifest) {
  const file = storedZip([["manifest.json", manifest]], name);
  return Buffer.from(await file.arrayBuffer());
}

async function managedRestoreFixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-mme-restore-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const releaseId = "a".repeat(64);
  const packages = [
    { id: "mme-test-core", version: "1.0.0", role: "core", name: "Mme-Test-Core-1.0.0.yuactionmod" },
    { id: "mme-test-t01", version: "2.0.0", role: "category", categoryId: "T01", name: "Mme-Test-T01-2.0.0.yuactionmod" }
  ];
  const hostPackage = { id: "worldgen-biomes", version: "0.3.0", role: "host", name: "WorldGen-Biomes-0.3.0.yuactionmod", path: "host/WorldGen-Biomes-0.3.0.yuactionmod" };
  for (const pkg of packages) {
    pkg.path = pkg.name;
    pkg.bytes = await makePackage(pkg.name, minimalPackManifest(pkg.id, pkg.version));
    pkg.sha256 = sha256(pkg.bytes);
  }
  hostPackage.bytes = await makePackage(hostPackage.name, minimalPackManifest(hostPackage.id, hostPackage.version));
  hostPackage.sha256 = sha256(hostPackage.bytes);
  const allPackages = [...packages, hostPackage];
  const payloads = new Map();
  payloads.set("catalog.json", jsonBytes({ schemaVersion: "mme-distribution-catalog-v1", dependencyHistory: [], worlds: [] }));
  for (const pkg of allPackages) payloads.set(pkg.path, pkg.bytes);

  const fixture = {
    root, releaseId, packages, hostPackage, allPackages, payloads, manifest: null, index: null,
    config: {
      schemaVersion: "mme-g16-managed-distribution-v1", releaseId,
      manifest: "distribution/mme/manifest.json", manifestSha256: null, catalogSha256: null,
      runtimeBuildId: "b".repeat(64),
      packages: allPackages.map(pkg => ({ id: pkg.id, sha256: pkg.sha256 }))
    },
    async rebuildIndex() {
      fixture.index = {
        schemaVersion: "mme-distribution-index-v1", releaseId,
        packages: allPackages.map(pkg => ({
          id: pkg.id, version: pkg.version, path: pkg.path, sha256: pkg.sha256, role: pkg.role,
          ...(pkg.categoryId ? { categoryId: pkg.categoryId } : {})
        }))
      };
      payloads.set("index.json", jsonBytes(fixture.index));
    },
    async persist() {
      const rows = [];
      for (const [relative, raw] of payloads) {
        const sourceFile = "distribution/mme/archives/" + relative + ".gz";
        rows.push({ path: relative, bytes: raw.length, sha256: sha256(raw), source: { format: "gzip", file: sourceFile, sha256: sha256(gzip(raw)) } });
        const target = path.join(root, ...sourceFile.split("/"));
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, gzip(raw));
      }
      fixture.manifest = { schemaVersion: "mme-managed-manifest-v1", releaseId, files: rows };
      const manifestBytes = jsonBytes(fixture.manifest);
      fixture.config.manifestSha256 = sha256(manifestBytes);
      fixture.config.catalogSha256 = rows.find(row => row.path === "catalog.json").sha256;
      await mkdir(path.join(root, "tools", "mme-g16"), { recursive: true });
      await mkdir(path.join(root, "distribution", "mme"), { recursive: true });
      await writeFile(path.join(root, "distribution", "mme", "manifest.json"), manifestBytes);
      await writeFile(path.join(root, "tools", "mme-g16", "distribution.v1.json"), jsonBytes(fixture.config));
    },
    // Persist a mutated manifest (rows only) together with its pinned hash.
    async rewriteManifest(mutate) {
      mutate(fixture.manifest);
      const manifestBytes = jsonBytes(fixture.manifest);
      fixture.config.manifestSha256 = sha256(manifestBytes);
      await writeFile(path.join(root, "distribution", "mme", "manifest.json"), manifestBytes);
      await writeFile(path.join(root, "tools", "mme-g16", "distribution.v1.json"), jsonBytes(fixture.config));
    },
    async writeHostDist(bytes) {
      const relative = HOST_PACKAGE_DIST_PATHS.find(candidate => path.basename(candidate) === hostPackage.name);
      const target = path.join(root, ...relative.split("/"));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, bytes);
      return target;
    },
    archivePath(relative) {
      return path.join(root, "distribution", "mme", "archives", relative + ".gz");
    }
  };
  await fixture.rebuildIndex();
  await fixture.persist();
  return fixture;
}

test("DSR-01 the restore authenticates the pinned originals and writes atomically", async t => {
  const fixture = await managedRestoreFixture(t);
  await fixture.writeHostDist(fixture.hostPackage.bytes);
  const logs = [];
  const result = await restoreBundledManagedPackages({ root: fixture.root, log: message => logs.push(message), enforceManagedShape: false, fixture: true });
  assert.equal(result.restoredCount, 2);
  assert.equal(result.prepareManagedDistributionCalled, false);
  assert.equal(result.allManagedCompressedInputsVerified, true);
  assert.equal(result.hostDuplicateCount, 1);
  assert.equal(result.hostDuplicates[0].identical, true);
  assert.equal(result.restored[0].gzipSha256.length, 64);
  assert.equal(logs.length, 1);
  for (const pkg of fixture.packages) {
    const written = await readFile(path.join(fixture.root, "dist", "mega-mega-expansion", pkg.name));
    assert.equal(sha256(written), pkg.sha256);
    assert.equal(written.length, pkg.bytes.length);
  }
  const leftovers = (await readdir(path.join(fixture.root, "dist", "mega-mega-expansion"))).filter(name => name.endsWith(".tmp"));
  assert.deepEqual(leftovers, []);
  const contract = await authenticateManagedPackageSet({ root: fixture.root, fixture: true });
  assert.equal(contract.restorable.length, 2);
  assert.equal(contract.host.length, 1);
});

test("DSR-01 the restore fails closed on corrupt or mismatched originals", async t => {
  const fixture = await managedRestoreFixture(t);
  await fixture.writeHostDist(fixture.hostPackage.bytes);
  const pkg = fixture.packages[0];
  const archive = fixture.archivePath(pkg.path);

  // A tampered gzip original never reaches dist/.
  const original = await readFile(archive);
  await writeFile(archive, Buffer.concat([original, Buffer.from([0])]));
  await assert.rejects(() => restoreBundledManagedPackages({ root: fixture.root, enforceManagedShape: false, fixture: true }), /compressed original changed|gzip original is corrupt/u);
  await writeFile(archive, original);
  await assert.rejects(() => stat(path.join(fixture.root, "dist", "mega-mega-expansion", pkg.name)), /ENOENT/u);

  // A valid gzip that expands to different bytes must fail on the expanded hash.
  const different = Buffer.concat([pkg.bytes, Buffer.from([0])]);
  const differentGzip = gzip(different);
  await writeFile(archive, differentGzip);
  await fixture.rewriteManifest(manifest => {
    manifest.files.find(row => row.path === pkg.path).source.sha256 = sha256(differentGzip);
  });
  await assert.rejects(() => restoreBundledManagedPackages({ root: fixture.root, enforceManagedShape: false, fixture: true }), /expanded size changed|expanded content changed/u);
  await writeFile(archive, original);
  await fixture.persist();

  // A manifest that does not match its pinned sha256 fails before reading payloads.
  const manifestPath = path.join(fixture.root, "distribution", "mme", "manifest.json");
  await writeFile(manifestPath, jsonBytes({ ...fixture.manifest, releaseId: "c".repeat(64) }));
  await assert.rejects(() => authenticateManagedPackageSet({ root: fixture.root, fixture: true }), /does not match the pinned manifestSha256/u);
  await fixture.persist();

  // A release index whose package hash differs from the pin fails closed.
  const patched = structuredClone(fixture.index);
  patched.packages.find(row => row.id === pkg.id).sha256 = "d".repeat(64);
  fixture.payloads.set("index.json", jsonBytes(patched));
  await fixture.persist();
  await assert.rejects(() => authenticateManagedPackageSet({ root: fixture.root, fixture: true }), /pin differs from the release index|Manifest expanded sha256 differs/u);
});

test("DSR-01 a package manifest whose id/version differs from the release index is rejected", async t => {
  const fixture = await managedRestoreFixture(t);
  // Rebuild the first package with a different manifest identity and adopt its
  // real hashes everywhere, so only the id/version comparison can fail.
  const pkg = fixture.packages[0];
  const bytes = await makePackage(pkg.name, minimalPackManifest("mme-wrong-id", "9.9.9"));
  pkg.bytes = bytes;
  pkg.sha256 = sha256(bytes);
  fixture.payloads.set(pkg.path, bytes);
  fixture.config.packages.find(row => row.id === pkg.id).sha256 = pkg.sha256;
  await fixture.rebuildIndex();
  await fixture.persist();
  await assert.rejects(() => restoreBundledManagedPackages({ root: fixture.root, enforceManagedShape: false, fixture: true }), /manifest id differs|manifest version differs/u);
});

test("DSR-01 a differing managed host duplicate is reported and never overwritten", async t => {
  const fixture = await managedRestoreFixture(t);
  const differing = Buffer.concat([fixture.hostPackage.bytes, Buffer.from([0])]);
  const distPath = await fixture.writeHostDist(differing);
  await assert.rejects(
    () => restoreBundledManagedPackages({ root: fixture.root, enforceManagedShape: false, fixture: true }),
    error => /refusing to overwrite/u.test(error.message)
      && error.message.includes(fixture.hostPackage.id)
      && error.message.includes(sha256(fixture.hostPackage.bytes))
      && error.message.includes(sha256(differing))
  );
  assert.equal(sha256(await readFile(distPath)), sha256(differing), "the bundled builder output must not be overwritten");
});

test("DSR-01 a symlinked restore output directory is rejected", async t => {
  const fixture = await managedRestoreFixture(t);
  await fixture.writeHostDist(fixture.hostPackage.bytes);
  const outside = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-mme-outside-"));
  t.after(() => rm(outside, { recursive: true, force: true }));
  await mkdir(path.join(fixture.root, "dist"), { recursive: true });
  try { await symlink(outside, path.join(fixture.root, "dist", "mega-mega-expansion"), "junction"); }
  catch (error) { t.skip("symlink creation is not permitted on this platform: " + error.code); return; }
  await assert.rejects(() => restoreBundledManagedPackages({ root: fixture.root, enforceManagedShape: false, fixture: true }), /must be a real directory|must not be a link or junction/u);
  assert.deepEqual(await readdir(outside), []);
});

// ---------------------------------------------------------------------------
// Browser bundled runtime: cache / dist / generation safety (DSR server path).
// ---------------------------------------------------------------------------

async function browserFixture(root, { name = "browser-pack", version = "1.0.0", packId = "browser-pack" } = {}) {
  const manifest = { api: "3.0", kind: "map-visual", id: packId, name: "Browser Pack", version, author: "Test" };
  const file = storedZip([["manifest.json", manifest]], name + ".yuactionmod");
  const inspected = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const bytes = new Uint8Array(await file.arrayBuffer());
  inspected.archive.dispose();
  const resourceRoot = "bundled-mods/" + packId + "/" + version;
  const distRelative = "dist/" + name + "/" + name + ".yuactionmod";
  const target = path.join(root, ...distRelative.split("/"));
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  const expanded = await expandYuActionModArchive(bytes, {
    key: packId + "@" + version, resourceRoot, integrity: inspected.integrity,
    mediaProfile: inspected.mediaProfile, fileName: name + ".yuactionmod"
  });
  const catalogBytes = Buffer.from(JSON.stringify(expanded.catalog, null, 2) + "\n");
  const entry = {
    ...expanded.indexEntry, file: distRelative, bytes: bytes.length, sha256: sha256(bytes),
    integrity: inspected.integrity, mediaProfile: inspected.mediaProfile,
    resourceCatalogSha256: sha256(catalogBytes), defaultEnabled: true, source: "bundled",
    dependencies: [], warnings: []
  };
  const index = { schemaVersion: 1, packs: [entry] };
  return { bytes, distRelative, target, entry, index, indexBytes: Buffer.from(JSON.stringify(index)) };
}

test("DSR-01 browser runtime: cache present with dist missing repairs the directly servable archive", async t => {
  const sourceRoot = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-browser-runtime-"));
  t.after(() => rm(sourceRoot, { recursive: true, force: true }));
  const fixture = await browserFixture(sourceRoot);
  const first = await prepareBrowserBundledRuntime({
    sourceRoot, indexBytes: fixture.indexBytes, buildMissingArtifacts: async () => { throw new Error("must not rebuild: dist is complete"); }
  });
  assert.equal(JSON.parse((await first("bundled-mods/browser-pack/1.0.0/manifest.json")).toString("utf8")).id, "browser-pack");

  // The expanded resource cache is complete, but the directly servable
  // archive is gone: caching alone is not distribution completeness (P1-01).
  // This fixture pack is not part of the managed distribution, so the official
  // builder path owns it and the valid cache must not be rebuilt.
  const tree = path.join(sourceRoot, "work", "browser-bundled-runtime", sha256(fixture.indexBytes));
  const sentinel = path.join(tree, "cache-sentinel.txt");
  await writeFile(sentinel, "keep");
  await rm(fixture.target);
  let builds = 0;
  const second = await prepareBrowserBundledRuntime({
    sourceRoot, indexBytes: fixture.indexBytes,
    buildMissingArtifacts: async () => {
      builds += 1;
      await mkdir(path.dirname(fixture.target), { recursive: true });
      await writeFile(fixture.target, fixture.bytes);
    }
  });
  assert.equal(builds, 1, "a missing directly servable archive must be repaired, never ignored because the cache exists");
  assert.equal(sha256(await readFile(fixture.target)), fixture.entry.sha256, "the repaired archive must match the catalog identity");
  assert.equal(await readFile(sentinel, "utf8"), "keep", "a valid expansion cache must not be regenerated");
  assert.equal(JSON.parse((await second("bundled-mods/browser-pack/1.0.0/manifest.json")).toString("utf8")).id, "browser-pack");
});

test("DSR-01 browser runtime: cache missing with dist present builds the tree, and a failed build fails closed", async t => {
  const sourceRoot = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-browser-runtime-"));
  t.after(() => rm(sourceRoot, { recursive: true, force: true }));
  const fixture = await browserFixture(sourceRoot);
  let builds = 0;
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot, indexBytes: fixture.indexBytes, buildMissingArtifacts: async () => { builds += 1; }
  });
  assert.equal(builds, 0, "present dist artifacts must not trigger a rebuild");
  assert.equal(JSON.parse((await readBundle("bundled-mods/browser-pack/1.0.0/manifest.json")).toString("utf8")).id, "browser-pack");

  // A different catalog generation (new index bytes) is not served from the
  // previous cache: the new generation is rebuilt from its own dist artifacts.
  const next = await browserFixture(sourceRoot, { name: "browser-pack-v2", version: "2.0.0", packId: "browser-pack" });
  await rm(next.target);
  let generationBuilds = 0;
  const rebuilt = await prepareBrowserBundledRuntime({
    sourceRoot, indexBytes: next.indexBytes,
    buildMissingArtifacts: async () => {
      generationBuilds += 1;
      await mkdir(path.dirname(next.target), { recursive: true });
      await writeFile(next.target, next.bytes);
    }
  });
  assert.equal(generationBuilds, 1, "a changed catalog generation must rebuild instead of reusing the old tree");
  assert.equal(JSON.parse((await rebuilt("bundled-mods/browser-pack/2.0.0/manifest.json")).toString("utf8")).version, "2.0.0");

  // No cache and a failed artifact build is an explicit failure, never a
  // silently incomplete runtime tree.
  const emptyRoot = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-browser-runtime-"));
  t.after(() => rm(emptyRoot, { recursive: true, force: true }));
  const emptyFixture = await browserFixture(emptyRoot);
  await rm(path.join(emptyRoot, "dist"), { recursive: true, force: true });
  await assert.rejects(() => prepareBrowserBundledRuntime({
    sourceRoot: emptyRoot, indexBytes: emptyFixture.indexBytes, buildMissingArtifacts: async () => {}
  }), /ENOENT|no such file/u);
});

test("DSR-01 browser runtime: a tampered expansion cache fails closed instead of serving drift", async t => {
  const sourceRoot = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-browser-runtime-"));
  t.after(() => rm(sourceRoot, { recursive: true, force: true }));
  const fixture = await browserFixture(sourceRoot);
  const readBundle = await prepareBrowserBundledRuntime({
    sourceRoot, indexBytes: fixture.indexBytes, buildMissingArtifacts: async () => {}
  });
  await readBundle("bundled-mods/browser-pack/1.0.0/manifest.json");
  const tree = path.join(sourceRoot, "work", "browser-bundled-runtime", sha256(fixture.indexBytes));
  const manifestFile = path.join(tree, "browser-pack", "1.0.0", "manifest.json");
  const bytes = await readFile(manifestFile);
  await writeFile(manifestFile, Buffer.concat([bytes, Buffer.from(" ")]));
  const tampered = await prepareBrowserBundledRuntime({
    sourceRoot, indexBytes: fixture.indexBytes, buildMissingArtifacts: async () => {}
  });
  await assert.rejects(() => tampered("bundled-mods/browser-pack/1.0.0/manifest.json"), /展開済み同梱MODファイルが一致しません/u);
});
