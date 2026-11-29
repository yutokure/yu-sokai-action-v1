import { MOD3_LIMITS } from "../mods3/constants.js";
import { hashText32, stableStringify } from "../mods3/hash.js";
import { boundsContains, normalizeWorldgen45Bounds } from "./canonical-window.js";

const DEFAULT_ANCHOR_ID_PATTERN = /^[A-Za-z0-9_.:-]{1,256}$/;
const DEFAULT_ROLE_PATTERN = /^[A-Za-z0-9_.:-]{1,256}$/;
const FORBIDDEN_ROLE_TOKENS = Object.freeze(["road", "path", "route", "infrastructure", "graph", "gameplay"]);

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(path, message) {
  throw new Error(`${path}: ${message}`);
}

function finiteNumber(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) fail(path, "有限値が必要です");
  return number;
}

function hashValue(prefix, value) {
  return `${prefix}-${hashText32(stableStringify(value)).toString(16).padStart(8, "0")}`;
}

function safeReference(value, path, pattern = DEFAULT_ROLE_PATTERN) {
  if (typeof value !== "string" || !pattern.test(value)) fail(path, "安全なresource referenceが必要です");
  return value;
}

/**
 * Normalize the owner snapshot consumed by Gate L and Gate I.
 *
 * A definitionHash that is absent, or is exactly the host-computed
 * canonical definition hash, is not a caller declaration. This rule is
 * deliberately shared so raw -> Gate I and raw -> Gate L -> Gate I
 * produce the same computedIntentHash.
 */
export function normalizeSettlementIntent(value, bounds, {
  path = "$settlementIntent",
  allowNull = false,
  minAnchors = 0,
  anchorIdPattern = DEFAULT_ANCHOR_ID_PATTERN,
  rolePattern = DEFAULT_ROLE_PATTERN
} = {}) {
  if (value === undefined || value === null) {
    if (allowNull) return null;
    fail(path, "canonical typed settlement-intentだけを受け付けます");
  }
  if (!isPlainObject(value) || value.type !== "settlement-intent") {
    fail(path, "canonical typed settlement-intentだけを受け付けます");
  }
  const allowedKeys = new Set([
    "type", "bounds", "anchors", "definitionHash", "settlementIntentHash",
    "computedDefinitionHash", "computedIntentHash"
  ]);
  for (const key of Object.keys(value)) if (!allowedKeys.has(key)) {
    fail(`${path}.${key}`, "producer/downstream拡張は許可されません");
  }
  const intentBounds = normalizeWorldgen45Bounds(value.bounds, `${path}.bounds`);
  // The settlement intent is a semantic sub-region *inside* the owning plan /
  // architecture window.  The canonical plan bounds must therefore contain the
  // intent region (not the other way round).
  if (!boundsContains(bounds, intentBounds)) fail(`${path}.bounds`, "settlement intent boundsはplan/architecture canonical bounds内に収まる必要があります");
  if (!Array.isArray(value.anchors) || value.anchors.length < minAnchors || value.anchors.length > MOD3_LIMITS.worldgen45.connectorPoints) {
    fail(`${path}.anchors`, `${minAnchors}〜${MOD3_LIMITS.worldgen45.connectorPoints}件のanchorが必要です`);
  }
  const ids = new Set();
  const anchors = value.anchors.map((anchor, index) => {
    const anchorPath = `${path}.anchors[${index}]`;
    if (!isPlainObject(anchor)) fail(anchorPath, "anchor objectが必要です");
    for (const key of Object.keys(anchor)) if (!["id", "x", "y", "role", "weight"].includes(key)) {
      fail(`${anchorPath}.${key}`, "未対応のanchor項目です");
    }
    if (typeof anchor.id !== "string" || !anchorIdPattern.test(anchor.id)) fail(`${anchorPath}.id`, "安全なanchor IDが必要です");
    if (ids.has(anchor.id)) fail(`${anchorPath}.id`, "anchor IDが重複しています");
    ids.add(anchor.id);
    const x = finiteNumber(anchor.x, `${anchorPath}.x`);
    const y = finiteNumber(anchor.y, `${anchorPath}.y`);
    if (x < intentBounds.x || y < intentBounds.y
      || x >= intentBounds.x + intentBounds.width || y >= intentBounds.y + intentBounds.height) {
      fail(anchorPath, "intent bounds内のworld-coordinateが必要です");
    }
    const role = anchor.role === undefined ? "settlement" : safeReference(String(anchor.role), `${anchorPath}.role`, rolePattern);
    const normalizedRole = role.toLowerCase();
    if (FORBIDDEN_ROLE_TOKENS.some(token => normalizedRole.includes(token))) {
      fail(`${anchorPath}.role`, "downstream roleは許可されません");
    }
    const weight = anchor.weight === undefined ? 1 : finiteNumber(anchor.weight, `${anchorPath}.weight`);
    if (weight <= 0) fail(`${anchorPath}.weight`, "正のweightが必要です");
    return Object.freeze({ id: anchor.id, x, y, role, weight });
  });
  const canonical = Object.freeze({
    type: "settlement-intent",
    bounds: intentBounds,
    anchors: Object.freeze([...anchors].sort((left, right) => left.id.localeCompare(right.id)))
  });
  const computedDefinitionHash = hashValue("gate-i-settlement-definition", canonical);
  const declaredDefinitionHash = typeof value.definitionHash === "string" && value.definitionHash
    ? value.definitionHash
    : null;
  const definitionHashInput = declaredDefinitionHash && declaredDefinitionHash !== computedDefinitionHash
    ? declaredDefinitionHash
    : null;
  const computedIntentHash = hashValue("gate-i-settlement-intent", {
    canonical,
    definitionHash: definitionHashInput
  });
  return Object.freeze({
    ...canonical,
    definitionHash: declaredDefinitionHash || computedDefinitionHash,
    settlementIntentHash: typeof value.settlementIntentHash === "string" && value.settlementIntentHash
      ? value.settlementIntentHash
      : computedIntentHash,
    computedDefinitionHash,
    computedIntentHash
  });
}
