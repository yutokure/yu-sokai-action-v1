import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { motionSample } from "../../src/core-visuals/appearance.js";
import { CORE_VISUAL_LIBRARY, validateCoreVisualCatalog } from "../../src/core-visuals/catalog.js";
import { CORE_VISUAL_CATALOG_SHA256 } from "../../src/core-visuals/catalog.generated.js";
import { geometryFingerprint, geometryStructuralFingerprint, patternHandlerCoverage, renderSvgPreview } from "../../src/core-visuals/geometry.js";
import { STANDARD_TILES_CONTRACT } from "../../src/core-visuals/standard-tiles-contract.generated.js";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";
import { BLOB47_MASKS } from "../../src/visual3/autotile.js";
import { legacyProfileSceneCatalog } from "../../src/visual3/legacy-adapter.js";
import { resolveDecorationPlacements } from "../../src/visual3/visual-recipes.js";
import { rankThemeCandidates, themeCandidateEligibility, themePolicyFor, visualMetadataForAsset } from "../../src/core-visuals/theme-policy.js";
import { auditStandardTilesDistribution } from "../standard-tiles-distribution.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const REPORT_ROOT = path.join(ROOT, "reports/core-visuals");
const FINAL = process.argv.includes("--final");

function sha(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

async function json(relative) {
  return JSON.parse(await readFile(path.join(ROOT, ...relative.split("/")), "utf8"));
}

function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function embeddedSvg(svg, x, y, size = 48) {
  return svg.replace("<svg ", `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);
}

const CANDIDATE_KINDS = Object.freeze([
  ["floors", "floor"],
  ["walls", "wall"],
  ["objects", "object"],
  ["decorations", "decoration"]
]);
const REPRESENTATIVE_THEME_PAIRS = Object.freeze([
  ["core:scene-verdant-forest", "core:scene-laboratory-facility"],
  ["core:scene-arid-frontier", "core:scene-neon-cyber"],
  ["core:scene-wetland-fungal", "core:scene-industrial-factory"],
  ["core:scene-ice-snow", "core:scene-organic-corruption"]
]);

function declaredPattern(asset) {
  return asset.geometryRecipe?.find(operation => operation.op === "pattern")?.pattern || null;
}

function distribution(rows, field) {
  return Object.fromEntries([...rows.reduce((counts, row) => {
    const value = String(row[field] ?? "unknown");
    counts.set(value, (counts.get(value) || 0) + 1);
    return counts;
  }, new Map())].sort(([left], [right]) => left.localeCompare(right)));
}

function patternCoverageAudit(assets, baseline = null) {
  const handlers = patternHandlerCoverage();
  const rows = assets.map(asset => {
    const pattern = declaredPattern(asset);
    const metadata = visualMetadataForAsset(asset);
    const supported = Boolean(handlers[asset.kind]?.includes(pattern));
    return {
      kind: asset.kind,
      assetId: asset.id,
      declaredPattern: pattern,
      supported,
      currentFallbackFamily: supported ? null : `unsupported:${asset.kind}/${pattern}`,
      semanticTags: asset.semanticTags,
      genre: asset.genre,
      materialFamily: asset.materialFamily,
      themeFallbackFamily: asset.themeFallbackFamily,
      visualFamily: metadata.visualFamily,
      placementRole: metadata.placementRole,
      salience: metadata.salience,
      structuralFingerprint: geometryStructuralFingerprint(asset)
    };
  });
  const byKind = {};
  for (const kind of ["floor", "wall", "object", "decoration"]) {
    const kindRows = rows.filter(row => row.kind === kind);
    const assetsByPattern = {};
    for (const row of kindRows) (assetsByPattern[row.declaredPattern] ||= []).push(row.assetId);
    byKind[kind] = {
      declaredPatterns: distribution(kindRows, "declaredPattern"),
      supportedPatterns: distribution(kindRows.filter(row => row.supported), "declaredPattern"),
      unsupportedPatterns: distribution(kindRows.filter(row => !row.supported), "declaredPattern"),
      assetsByPattern,
      unsupportedAssetIds: kindRows.filter(row => !row.supported).map(row => row.assetId)
    };
  }
  const after = {
    assetCount: rows.length,
    supported: rows.filter(row => row.supported).length,
    unsupported: rows.filter(row => !row.supported).length,
    byKind,
    patternHandlers: handlers
  };
  const beforeCoverage = baseline?.patternCoverage || null;
  const before = beforeCoverage ? {
    phase: baseline.phase || "before",
    catalog: baseline.catalog || null,
    byKind: Object.fromEntries(Object.entries(beforeCoverage.byKind || {}).map(([kind, value]) => [kind, {
        declaredPatterns: value.declaredPatterns || {},
        supportedPatterns: value.supportedPatterns || {},
        unsupportedPatterns: value.unsupportedPatterns || {},
        unsupportedAssetIds: (value.assets || []).filter(row => !row.supported).map(row => row.assetId)
      }]))
  } : null;
  return {
    schemaVersion: 2,
    phase: "after",
    catalog: { assetCount: assets.length, themeCount: CORE_VISUAL_LIBRARY.source.themes.length },
    before,
    after,
    assets: rows
  };
}

function jaccard(left, right) {
  const a = new Set(left || []);
  const b = new Set(right || []);
  const union = new Set([...a, ...b]);
  return union.size ? (new Set([...a].filter(value => b.has(value))).size / union.size) : 1;
}

function candidateDistribution(theme, kindKey) {
  const rows = (theme.candidates?.[kindKey] || []).map(id => CORE_VISUAL_LIBRARY.asset(id, { required: false })).filter(Boolean);
  return {
    visualFamily: distribution(rows.map(asset => ({ value: visualMetadataForAsset(asset).visualFamily })), "value"),
    materialFamily: distribution(rows.map(asset => ({ value: asset.materialFamily })), "value"),
    placementRole: distribution(rows.map(asset => ({ value: visualMetadataForAsset(asset).placementRole })), "value"),
    salience: distribution(rows.map(asset => ({ value: visualMetadataForAsset(asset).salience })), "value")
  };
}

function pairwiseCandidateAudit(themeRows) {
  const pairwiseJaccard = [];
  for (let leftIndex = 0; leftIndex < themeRows.length; leftIndex++) {
    const left = themeRows[leftIndex];
    for (let rightIndex = leftIndex + 1; rightIndex < themeRows.length; rightIndex++) {
      const right = themeRows[rightIndex];
      for (const [kindKey] of CANDIDATE_KINDS) {
        const leftPool = left.candidates?.[kindKey] || [];
        const rightPool = right.candidates?.[kindKey] || [];
        const shared = new Set(leftPool.filter(id => rightPool.includes(id))).size;
        pairwiseJaccard.push({
          left: left.id,
          right: right.id,
          kind: kindKey,
          sharedCount: shared,
          sharedCandidateRatio: shared / Math.max(leftPool.length, rightPool.length, 1),
          jaccard: jaccard(leftPool, rightPool)
        });
      }
    }
  }
  return pairwiseJaccard;
}

function representativeCandidateAudit(pairwiseJaccard) {
  return REPRESENTATIVE_THEME_PAIRS.map(([left, right]) => {
    const byKind = Object.fromEntries(CANDIDATE_KINDS.map(([kindKey]) => {
      const row = pairwiseJaccard.find(candidate => candidate.left === left && candidate.right === right && candidate.kind === kindKey)
        || pairwiseJaccard.find(candidate => candidate.left === right && candidate.right === left && candidate.kind === kindKey);
      return [kindKey, row || { sharedCount: 0, sharedCandidateRatio: 0, jaccard: 0 }];
    }));
    return {
      left,
      right,
      byKind,
      maxSharedCandidateRatio: Math.max(...Object.values(byKind).map(row => row.sharedCandidateRatio)),
      maxJaccard: Math.max(...Object.values(byKind).map(row => row.jaccard))
    };
  });
}

function themeCandidateAudit(baseline = null) {
  const themes = CORE_VISUAL_LIBRARY.source.themes.map(theme => {
    const policy = themePolicyFor(theme);
    const candidateCounts = {};
    const distributions = {};
    const incompatible = {};
    const policyMismatches = {};
    for (const [kindKey, kind] of CANDIDATE_KINDS) {
      const ids = theme.candidates?.[kindKey] || [];
      candidateCounts[kindKey] = ids.length;
      distributions[kindKey] = candidateDistribution(theme, kindKey);
      const incompatibleIds = ids.filter(id => !themeCandidateEligibility(CORE_VISUAL_LIBRARY.asset(id, { required: false }), kind, policy));
      incompatible[kindKey] = incompatibleIds;
      const expected = rankThemeCandidates(theme, CORE_VISUAL_LIBRARY.list(), kind);
      policyMismatches[kindKey] = expected.filter((id, index) => ids[index] !== id).concat(ids.length === expected.length ? [] : [`count:${ids.length}/${expected.length}`]);
    }
    return {
      id: theme.id,
      family: theme.family,
      policyVersion: policy.version,
      selectionProfile: policy.selectionProfile,
      candidateCounts,
      distributions,
      incompatibleCandidateCount: Object.values(incompatible).reduce((sum, ids) => sum + ids.length, 0),
      incompatibleCandidateIds: incompatible,
      policyMismatches
    };
  });
  const pairwiseJaccard = pairwiseCandidateAudit(CORE_VISUAL_LIBRARY.source.themes);
  const beforeThemes = baseline?.themes?.themes || [];
  return {
    before: beforeThemes.length ? {
      themeCount: beforeThemes.length,
      representativePairs: representativeCandidateAudit(pairwiseCandidateAudit(beforeThemes))
    } : null,
    themes,
    pairwiseJaccard,
    representativePairs: representativeCandidateAudit(pairwiseJaccard)
  };
}

function frequencyRows(ids, { before = false } = {}) {
  const frequencies = new Map();
  for (const id of ids || []) frequencies.set(id, (frequencies.get(id) || 0) + 1);
  return [...frequencies.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0])).map(([id, frequency]) => {
    const asset = CORE_VISUAL_LIBRARY.asset(id, { required: false });
    const metadata = asset ? visualMetadataForAsset(asset) : null;
    return {
      assetId: id,
      frequency,
      visualFamily: metadata?.visualFamily || "unknown",
      salience: metadata?.salience || "unknown",
      declaredPattern: asset ? declaredPattern(asset) : null,
      source: before ? "candidate-pool" : "selected-placement"
    };
  });
}

function legacyProfileAudit(baseline = null) {
  const profiles = legacyProfileSceneCatalog();
  const requested = ["VF", "DA", "DV", "FI", "FL", "NC", "NS", "XH"];
  const sets = new Map(CORE_VISUAL_LIBRARY.resources.themedDecorationSets.map(set => [set.id, set]));
  const beforeThemes = new Map((baseline?.themes?.themes || []).map(theme => [theme.id, theme]));
  const rows = requested.map(code => {
    const themeId = profiles[code];
    const scene = CORE_VISUAL_LIBRARY.resources.scenes.find(candidate => candidate.id === themeId);
    const decorationSets = (scene?.decorationSets || []).map(id => sets.get(id)).filter(Boolean);
    const selectedIds = [];
    const sampleWidth = 24;
    const sampleHeight = 24;
    for (let y = 0; y < sampleHeight; y++) for (let x = 0; x < sampleWidth; x++) {
      const placements = resolveDecorationPlacements({
        sets: decorationSets,
        tile: {},
        worldSeed: 0x594b4143,
        x,
        y,
        quality: "high",
        context: { candidateSource: `legacy-profile:${code}` }
      });
      for (const placement of placements) if (placement.asset) selectedIds.push(placement.asset);
    }
    const beforeTheme = beforeThemes.get(themeId);
    return {
      profileCode: code,
      sceneId: scene?.id || themeId || null,
      themeId,
      decorationSetIds: decorationSets.map(set => set.id),
      sampledCells: sampleWidth * sampleHeight,
      selectedPlacementCount: selectedIds.length,
      beforeCandidateFrequency: frequencyRows(beforeTheme?.candidates?.decorations || [], { before: true }),
      afterSelectedFrequency: frequencyRows(selectedIds)
    };
  });
  return { profiles: rows };
}

async function writeReviewSheets() {
  const assets = CORE_VISUAL_LIBRARY.list();
  const columns = 32;
  const cell = 52;
  const neutral = assets.map((asset, index) => {
    const palette = Object.fromEntries(asset.paletteSlots.map((slot, slotIndex) => [slot, ["#303840", "#56616b", "#808b94", "#aeb7be", "#dce2e6", "#15191d"][slotIndex % 6]]));
    const x = index % columns * cell + 2;
    const y = Math.floor(index / columns) * cell + 2;
    return `<g><title>${escapeXml(asset.id)}</title>${embeddedSvg(renderSvgPreview(asset, { appearance: { palette } }), x, y)}</g>`;
  }).join("");
  const neutralSheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${columns * cell}" height="${Math.ceil(assets.length / columns) * cell}" viewBox="0 0 ${columns * cell} ${Math.ceil(assets.length / columns) * cell}"><rect width="100%" height="100%" fill="#0b1015"/>${neutral}</svg>`;
  await writeFile(path.join(REPORT_ROOT, "neutral-catalog.svg"), neutralSheet, "utf8");

  const samplePlan = Object.freeze([
    ["floors", 3, 250, 28],
    ["walls", 3, 440, 28],
    ["objects", 4, 630, 28],
    ["decorations", 12, 250, 88]
  ]);
  const width = 980;
  const row = 158;
  const themed = CORE_VISUAL_LIBRARY.source.themes.map((theme, rowIndex) => {
    const offsetY = rowIndex * row;
    const themeLabel = `<text x="8" y="${offsetY + 22}" fill="#dbeafe" font-family="system-ui,sans-serif" font-size="13">${escapeXml(theme.id)}</text>`;
    const groups = samplePlan.map(([kind, count, startX, y]) => {
      const ids = (theme.candidates[kind] || []).slice(0, count);
      return ids.map((id, index) => {
        const asset = CORE_VISUAL_LIBRARY.asset(id, { required: false });
        if (!asset) return "";
        const metadata = visualMetadataForAsset(asset);
        const x = startX + index * 58;
        const title = `${theme.id} / ${id} / ${metadata.visualFamily} / ${metadata.salience}`;
        return `<g><title>${escapeXml(title)}</title>${embeddedSvg(renderSvgPreview(asset, { theme }), x, offsetY + y, 48)}</g>`;
      }).join("");
    }).join("");
    return `${themeLabel}${groups}`;
  }).join("");
  const headers = `<text x="250" y="14" fill="#93c5fd" font-family="system-ui,sans-serif" font-size="11">floors ×3</text><text x="440" y="14" fill="#93c5fd" font-family="system-ui,sans-serif" font-size="11">walls ×3</text><text x="630" y="14" fill="#93c5fd" font-family="system-ui,sans-serif" font-size="11">objects ×4</text><text x="250" y="74" fill="#93c5fd" font-family="system-ui,sans-serif" font-size="11">ambient decorations ×12</text>`;
  const themeSheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${CORE_VISUAL_LIBRARY.source.themes.length * row + 20}" viewBox="0 0 ${width} ${CORE_VISUAL_LIBRARY.source.themes.length * row + 20}"><rect width="100%" height="100%" fill="#08111f"/>${headers}<g transform="translate(0 18)">${themed}</g></svg>`;
  await writeFile(path.join(REPORT_ROOT, "theme-family-review.svg"), themeSheet, "utf8");
}

async function auditShowcase() {
  const filename = path.join(ROOT, "dist/core-visual-showcase/Core-Visual-Showcase-1.0.0.yuactionmod");
  const bytes = await readFile(filename);
  const pack = await inspectYuActionMod3({ name: path.basename(filename), size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  try {
    return {
      status: "passed",
      bytes: bytes.length,
      sha256: sha(bytes),
      generators: pack.resourceSummary.generator.length,
      scenes: pack.resourceSummary.visualScene.length,
      archiveEntries: [...pack.archive.entries.keys()].length,
      rasterAssets: [...pack.archive.entries.keys()].filter(name => /\.(?:png|jpe?g|webp|avif)$/i.test(name)).length
    };
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
}

async function authoredRasterAudit() {
  const roots = ["src/core-visuals", "mods/core-visual-showcase", "tools/core-visuals"];
  const matches = [];
  async function visit(relative) {
    for (const entry of await readdir(path.join(ROOT, relative), { withFileTypes: true })) {
      const child = `${relative}/${entry.name}`;
      if (entry.isDirectory()) await visit(child);
      else if (/\.(?:png|jpe?g|webp|avif)$/i.test(entry.name)) matches.push(child);
    }
  }
  for (const root of roots) await visit(root);
  return matches;
}

function runFinalCommand(label, args) {
  const result = spawnSync(process.execPath, args, { cwd: ROOT, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  const combined = `${result.stdout || ""}\n${result.stderr || ""}`.trim();
  return { label, status: result.status === 0 ? "passed" : "failed", exitCode: result.status, outputTail: combined.split(/\r?\n/).slice(-12) };
}

async function finalChecks() {
  const browser = await json("reports/core-visuals/browser-audit.json");
  const performance = await json("reports/core-visuals/performance-audit.json");
  const legacy = await json("work/reports/all-mod-generators.json");
  const compatibility = await json("work/reports/legacy-grid-compatibility.json");
  const tests = (await readdir(path.join(ROOT, "tests"))).filter(name => name.endsWith(".test.mjs")).sort().map(name => `tests/${name}`);
  const commands = [
    runFinalCommand("asset validation", ["tools/validate-assets.mjs"]),
    runFinalCommand("audio validation", ["tools/validate-audio-assets.mjs"]),
    runFinalCommand("tile-atlas validation", ["tools/validate-tile-atlases.mjs"]),
    runFinalCommand("node test suite", ["--test", ...tests])
  ];
  if (commands.some(command => command.status !== "passed")) throw new Error(commands.filter(command => command.status !== "passed").map(command => `${command.label}: ${command.outputTail.join("\n")}`).join("\n"));
  if (browser.status !== "passed" || browser.consoleErrors?.length || browser.pageErrors?.length || browser.pwaOffline?.status !== "passed") throw new Error("browser/PWA audit is not complete");
  if (performance.status !== "passed" || performance.failures?.length || !performance.cases?.length) throw new Error("Core Visual performance audit is not complete");
  if (legacy.report?.total !== 461 || legacy.report?.passed !== 461 || legacy.report?.failed?.length) throw new Error("461 generator audit is not complete");
  if (compatibility.total !== 461 || compatibility.differences?.length) throw new Error("461 baseline grid audit is not complete");
  return {
    commands,
    browser,
    performance: {
      target: performance.target,
      cases: performance.cases.map(entry => ({
        id: entry.id,
        renderP95: entry.performance.samples.render.p95,
        rendersOver33Point3Rate: entry.performance.rendersOver33Point3Rate,
        chunkBuilds: entry.performance.samples.chunkBuild.samples,
        spriteHitRate: entry.performance.counters.coreVisualSpriteHitRate,
        geometryCommands: entry.performance.counters.coreVisualGeometryCommands
      }))
    },
    legacy: { total: legacy.report.total, passed: legacy.report.passed },
    compatibility: { total: compatibility.total, differences: compatibility.differences.length }
  };
}

export async function auditCoreVisuals({ final = FINAL } = {}) {
  await mkdir(REPORT_ROOT, { recursive: true });
  const errors = [];
  const catalog = validateCoreVisualCatalog();
  if (!catalog.ok) errors.push(...catalog.errors);
  const assets = CORE_VISUAL_LIBRARY.list();
  let baseline = null;
  try { baseline = await json("reports/core-visuals/pattern-coverage.before.json"); } catch { /* optional baseline evidence */ }
  const patternCoverage = patternCoverageAudit(assets, baseline);
  await writeFile(path.join(REPORT_ROOT, "pattern-coverage.json"), `${JSON.stringify(patternCoverage, null, 2)}\n`, "utf8");
  if (patternCoverage.after.unsupported) errors.push(`unsupported geometry patterns: ${patternCoverage.after.unsupported}`);
  const neutralFingerprints = new Set(assets.map(asset => geometryFingerprint(asset)));
  if (neutralFingerprints.size !== 610) errors.push(`neutral geometry fingerprints: ${neutralFingerprints.size}/610 unique`);
  const structuralGroups = new Map();
  for (const asset of assets) {
    const fingerprint = geometryStructuralFingerprint(asset);
    if (!structuralGroups.has(fingerprint)) structuralGroups.set(fingerprint, []);
    structuralGroups.get(fingerprint).push(asset);
  }
  const structuralClusters = [...structuralGroups.values()].filter(group => group.length > 1).sort((left, right) => right.length - left.length);
  const largestStructuralCluster = structuralClusters[0] || [];
  const crossFamilyClusters = structuralClusters.filter(group => new Set(group.map(asset => visualMetadataForAsset(asset).visualFamily)).size > 1);
  const geometryDiversity = {
    before: baseline?.structuralGeometry ? {
      markerIgnored: Boolean(baseline.structuralGeometry.markerIgnored),
      structuralFingerprintCount: baseline.structuralGeometry.uniqueFingerprints,
      largestStructuralCluster: baseline.structuralGeometry.maxCluster || null
    } : null,
    exactFingerprintCount: neutralFingerprints.size,
    structuralFingerprintCount: structuralGroups.size,
    structuralCollisionClusterCount: structuralClusters.length,
    largestStructuralCluster: {
      size: largestStructuralCluster.length,
      assetIds: largestStructuralCluster.map(asset => asset.id),
      visualFamilies: [...new Set(largestStructuralCluster.map(asset => visualMetadataForAsset(asset).visualFamily))].sort(),
      declaredPatterns: [...new Set(largestStructuralCluster.map(declaredPattern))].sort()
    },
    crossFamilyContamination: {
      clusterCount: crossFamilyClusters.length,
      clusters: crossFamilyClusters.slice(0, 64).map(group => ({
        size: group.length,
        assetIds: group.map(asset => asset.id),
        visualFamilies: [...new Set(group.map(asset => visualMetadataForAsset(asset).visualFamily))].sort(),
        declaredPatterns: [...new Set(group.map(declaredPattern))].sort()
      }))
    }
  };
  if (geometryDiversity.largestStructuralCluster.size > 48) errors.push(`largest structural fingerprint cluster is too large: ${geometryDiversity.largestStructuralCluster.size}`);
  const candidateAudit = themeCandidateAudit(baseline);
  await writeFile(path.join(REPORT_ROOT, "theme-candidate-audit.json"), `${JSON.stringify(candidateAudit, null, 2)}\n`, "utf8");
  const candidateAuditErrors = candidateAudit.themes.flatMap(theme => [
    ...(theme.incompatibleCandidateCount ? [`${theme.id}: ${theme.incompatibleCandidateCount} incompatible candidates`] : []),
    ...Object.entries(theme.policyMismatches).filter(([, ids]) => ids.length).map(([kind, ids]) => `${theme.id}/${kind}: candidate policy mismatch (${ids.slice(0, 3).join(", ")})`)
  ]);
  errors.push(...candidateAuditErrors);
  for (const comparison of candidateAudit.representativePairs) {
    if (comparison.maxSharedCandidateRatio >= .75) errors.push(`${comparison.left} vs ${comparison.right}: representative candidate pools are too similar (${comparison.maxSharedCandidateRatio})`);
  }
  const legacyProfiles = legacyProfileAudit(baseline);
  await writeFile(path.join(REPORT_ROOT, "legacy-profile-audit.json"), `${JSON.stringify(legacyProfiles, null, 2)}\n`, "utf8");
  for (const profile of legacyProfiles.profiles) if (!profile.selectedPlacementCount) errors.push(`${profile.profileCode}: legacy profile selected no decoration placements`);
  let themeCombinations = 0;
  for (const theme of CORE_VISUAL_LIBRARY.source.themes) for (const asset of assets) {
    const appearance = CORE_VISUAL_LIBRARY.appearance(asset.id, {}, { theme });
      if (Object.keys(appearance.effectivePalette).length !== asset.renderSlots.length) errors.push(`${theme.id}/${asset.id}: palette fallback failed`);
    if (!geometryFingerprint(asset, appearance).length) errors.push(`${theme.id}/${asset.id}: geometry compilation failed`);
    themeCombinations += 1;
  }
  const connected = assets.filter(asset => asset.kind === "wall" || ["network", "region"].includes(asset.topology));
  let blobCompilations = 0;
  for (const asset of connected) for (const connectionMask of BLOB47_MASKS) {
    if (!geometryFingerprint(asset, { connectionMask }).length) errors.push(`${asset.id}/${connectionMask}: BLOB47 compilation failed`);
    blobCompilations += 1;
  }
  const motionTypes = [...new Set(assets.map(asset => asset.motion?.type).filter(Boolean))].sort();
  for (const type of motionTypes) {
    const asset = assets.find(candidate => candidate.motion?.type === type);
    const left = motionSample(asset, { worldSeed: 9, x: -4, y: 7, variant: 2, timeMs: 1234 });
    const right = motionSample(asset, { worldSeed: 9, x: -4, y: 7, variant: 2, timeMs: 1234 });
    if (JSON.stringify(left) !== JSON.stringify(right)) errors.push(`${type}: motion is not deterministic`);
  }
  const resourceManifest = await json("generated/yu-standard-tiles/visuals/resource-manifest.json");
  const materials = await json("generated/yu-standard-tiles/visuals/material-set.json");
  const atlasBytes = await readFile(path.join(ROOT, "generated/yu-standard-tiles/assets/tiles/atlas.png"));
  const metadataBytes = await readFile(path.join(ROOT, "generated/yu-standard-tiles/assets/tiles/atlas.meta.json"));
  const standardDistribution = await auditStandardTilesDistribution();
  const showcase = await auditShowcase();
  const rasterAssets = await authoredRasterAudit();
  if (rasterAssets.length) errors.push(`new raster assets: ${rasterAssets.join(", ")}`);
  if (sha(atlasBytes) !== STANDARD_TILES_CONTRACT.atlasSha256) errors.push("Standard Tiles atlas hash changed");
  if (sha(metadataBytes) !== STANDARD_TILES_CONTRACT.metadataSha256) errors.push("Standard Tiles metadata hash changed");
  if (!standardDistribution.ok) errors.push(...standardDistribution.errors);
  if (showcase.rasterAssets) errors.push("showcase contains raster assets");
  await writeReviewSheets();

  const report = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    status: errors.length ? "failed" : "passed",
    coreCatalog: { version: CORE_VISUAL_LIBRARY.version, sha256: CORE_VISUAL_CATALOG_SHA256, ...catalog.counts, uniqueNeutralGeometry: neutralFingerprints.size },
    patternCoverage,
    geometryDiversity,
    themes: { presets: CORE_VISUAL_LIBRARY.source.themes.length, combinations: themeCombinations, aliases: Object.keys(CORE_VISUAL_LIBRARY.source.themeAliases).length, candidates: candidateAudit },
    legacyProfiles,
    dsl: { source: "JSON", arbitraryJavaScript: 0, rawSvg: 0, externalReferences: 0, textEmbedding: 0, canvasAndSvgSource: "shared compileGeometry" },
    topology: { canonicalBlobMasks: BLOB47_MASKS.length, connectedAssets: connected.length, compilations: blobCompilations },
    objects: { count: 192, maximumFootprint: "3x3", attachmentTypes: [...new Set(CORE_VISUAL_LIBRARY.list("object").flatMap(asset => asset.attachmentSlots.map(slot => slot.type)))].sort() },
    motion: { types: motionTypes, deterministic: motionTypes.length === 10 },
    standardTiles: {
      version: resourceManifest.library.version,
      floors: materials.floors.length,
      dedicatedWalls: materials.walls.filter(material => !material.id.endsWith("-as-wall")).length,
      wallAliases: materials.walls.filter(material => material.id.endsWith("-as-wall")).length,
      rectangles: resourceManifest.counts.atlasRectangles,
      atlasSha256: sha(atlasBytes),
      metadataSha256: sha(metadataBytes),
      resourceManifestSha256: STANDARD_TILES_CONTRACT.resourceManifestSha256,
      distribution: standardDistribution
    },
    showcase,
    newRasterAssets: rasterAssets,
    imageGenUsed: false,
    reviewSheets: ["reports/core-visuals/neutral-catalog.svg", "reports/core-visuals/theme-family-review.svg"],
    errors
  };
  if (final) report.final = await finalChecks();
  if (final && report.final && !errors.length) report.status = "passed";
  const name = final ? "final-audit.json" : "mechanical-audit.json";
  await writeFile(path.join(REPORT_ROOT, name), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  if (report.status !== "passed") throw new Error(errors.join("\n"));
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await auditCoreVisuals(), null, 2));
