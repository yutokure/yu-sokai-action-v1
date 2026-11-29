import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MATERIAL3_ALLOWED_KEYS, MATERIAL3_ENUMS } from "../src/mods3/validation.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export async function auditMod3SchemaParity({ root = ROOT } = {}) {
  const errors = [];
  let schema;
  try {
    schema = JSON.parse(await readFile(path.join(root, "schemas", "mod3", "resources.schema.json"), "utf8"));
  } catch (error) {
    return { ok: false, errors: [`resources.schema.json unavailable: ${String(error?.message || error)}`] };
  }

  const material = schema.$defs?.material;
  const properties = material?.properties || {};
  const schemaKeys = Object.keys(properties).sort();
  const runtimeKeys = [...MATERIAL3_ALLOWED_KEYS].sort();
  if (JSON.stringify(schemaKeys) !== JSON.stringify(runtimeKeys)) {
    errors.push(`material keys differ: schema=[${schemaKeys.join(", ")}] runtime=[${runtimeKeys.join(", ")}]`);
  }

  for (const [field, values] of Object.entries(MATERIAL3_ENUMS)) {
    const schemaValues = properties[field]?.enum;
    if (!Array.isArray(schemaValues) || JSON.stringify(schemaValues) !== JSON.stringify([...values])) {
      errors.push(`${field} enum differs between schema and runtime validator`);
    }
  }

  const materialSetItems = schema.$defs?.materialSet?.allOf?.[1]?.properties;
  const floorItems = materialSetItems?.floors?.items;
  const wallItems = materialSetItems?.walls?.items;
  const floorForbidsWallTransform = floorItems?.not?.required?.includes("wallTextureTransform") === true;
  const wallUsesMaterialContract = wallItems?.$ref === "#/$defs/material";
  const closedMaterialKeys = material?.additionalProperties === false;
  if (!floorForbidsWallTransform) errors.push("materialSet.floors must forbid wallTextureTransform");
  if (!wallUsesMaterialContract) errors.push("materialSet.walls must use the closed material schema");
  if (!closedMaterialKeys) errors.push("material schema must reject unknown properties");

  return {
    ok: errors.length === 0,
    checks: {
      materialKeys: JSON.stringify(schemaKeys) === JSON.stringify(runtimeKeys),
      materialEnums: errors.every(error => !error.includes("enum differs")),
      floorForbidsWallTransform,
      wallUsesMaterialContract,
      closedMaterialKeys
    },
    errors
  };
}

function parseRoot(argv) {
  if (argv.length === 0) return ROOT;
  if (argv.length === 1 && argv[0].startsWith("--root=")) return path.resolve(argv[0].slice("--root=".length));
  if (argv.length === 2 && argv[0] === "--root") return path.resolve(argv[1]);
  throw new Error("Usage: node tools/mod3-schema-parity.mjs [--root <directory>]");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = await auditMod3SchemaParity({ root: parseRoot(process.argv.slice(2)) });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
