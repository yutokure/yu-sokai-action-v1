import test from "node:test";
import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { REALMS } from "../mods/fantasy-realms/world-cards.mjs";
import { disposeMod3Pack, inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import {
  MATERIAL3_ALLOWED_KEYS,
  MATERIAL3_ENUMS,
  validateResource3
} from "../src/mods3/validation.js";
import { MaterialRegistry3 } from "../src/visual3/material-registry.js";
import { auditMod3SchemaParity } from "../tools/mod3-schema-parity.mjs";
import { deterministicStoredZip, folderEntries } from "../tools/fantasy-realms/build-packages.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RESOURCES_SCHEMA_PATH = path.join(ROOT, "schemas", "mod3", "resources.schema.json");

async function readResourcesSchema() {
  return JSON.parse(await readFile(RESOURCES_SCHEMA_PATH, "utf8"));
}

function materialSet({ floor = {}, wall = {} } = {}) {
  return {
    id: "materials",
    floors: [{ id: "floor", color: "#718293", ...floor }],
    walls: [{ id: "wall", color: "#536475", ...wall }]
  };
}

// Evaluate the material-schema keywords used by these fixtures directly from
// the published schema document: closed keys, required keys, enum, and floor's
// not/required constraint.
function materialSchemaAcceptsFixture(resourcesSchema, collection, material) {
  const materialSchema = resourcesSchema.$defs.material;
  const itemSchema = resourcesSchema.$defs.materialSet.allOf[1].properties[collection].items;
  if (itemSchema.$ref !== "#/$defs/material") return false;
  if ((itemSchema.not?.required || []).some(key => Object.hasOwn(material, key))) return false;
  if ((materialSchema.required || []).some(key => !Object.hasOwn(material, key))) return false;
  if (materialSchema.additionalProperties === false
    && Object.keys(material).some(key => !Object.hasOwn(materialSchema.properties, key))) return false;
  return Object.entries(material).every(([key, value]) => {
    const propertySchema = materialSchema.properties[key];
    return !propertySchema?.enum || propertySchema.enum.includes(value);
  });
}

async function withPngDecodeShim(fn) {
  const previousBitmap = globalThis.createImageBitmap;
  const previousDocument = globalThis.document;
  globalThis.createImageBitmap = async blob => {
    const decoded = PNG.sync.read(Buffer.from(await blob.arrayBuffer()));
    return { width: decoded.width, height: decoded.height, data: decoded.data, close() {} };
  };
  globalThis.document = {
    createElement(type) {
      if (type !== "canvas") throw new Error(`unsupported test canvas: ${type}`);
      let bitmap = null;
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage(value) { bitmap = value; },
          getImageData: () => ({ data: bitmap?.data || new Uint8Array() })
        })
      };
    }
  };
  try {
    return await fn();
  } finally {
    if (previousBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = previousBitmap;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

function legacyMaterialKeyCheck(material, legacyAllowedKeys) {
  const unknown = Object.keys(material).find(key => !legacyAllowedKeys.has(key));
  if (unknown) throw new Error(`未対応フィールド: ${unknown}`);
}

test("RF-02 schema material keys and enums stay in parity with the runtime validator", async () => {
  const result = await auditMod3SchemaParity({ root: ROOT });
  assert.equal(result.ok, true, result.errors.join("; "));
  assert.deepEqual(Object.keys(result.checks).sort(), [
    "closedMaterialKeys",
    "floorForbidsWallTransform",
    "materialEnums",
    "materialKeys",
    "wallUsesMaterialContract"
  ]);
});

test("schema:check CLI exits nonzero for a real schema-validator mismatch", async () => {
  const root = await mkdtemp(path.join(tmpdir(), "yu-action-schema-check-"));
  try {
    const schemaPath = path.join(root, "schemas", "mod3", "resources.schema.json");
    await mkdir(path.dirname(schemaPath), { recursive: true });
    const schema = await readResourcesSchema();
    delete schema.$defs.material.properties.id;
    await writeFile(schemaPath, JSON.stringify(schema), "utf8");
    const cli = spawnSync(process.execPath, [
      path.join(ROOT, "tools", "mod3-schema-parity.mjs"),
      "--root", root
    ], { cwd: ROOT, encoding: "utf8", timeout: 30000 });
    assert.equal(cli.status, 1, cli.stdout + cli.stderr);
    assert.match(cli.stdout, /material keys differ/u);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("RF-02 wall and floor schema fixtures match validator constraints", async () => {
  const schema = await readResourcesSchema();
  const materialSchema = schema.$defs.material;
  const materialSetSchema = schema.$defs.materialSet.allOf[1].properties;
  const wallFixture = { id: "wall", color: "#536475", wallTextureTransform: "grid-mirror" };
  const floorFixture = { id: "floor", color: "#718293", wallTextureTransform: "grid-mirror" };
  const badWallFixture = { ...wallFixture, wallTextureTransform: "flip-x" };

  assert.deepEqual(materialSchema.properties.wallTextureTransform.enum, ["grid-mirror"]);
  assert.deepEqual(materialSetSchema.floors.items.not.required, ["wallTextureTransform"]);
  assert.equal(materialSetSchema.walls.items.$ref, "#/$defs/material");
  assert.equal(materialSchema.additionalProperties, false);
  assert.equal(materialSchemaAcceptsFixture(schema, "walls", wallFixture), true);
  assert.equal(materialSchemaAcceptsFixture(schema, "floors", floorFixture), false);
  assert.equal(materialSchemaAcceptsFixture(schema, "walls", badWallFixture), false);

  const validSet = materialSet({ wall: { wallTextureTransform: "grid-mirror" } });
  assert.equal(validateResource3("materialSet", validSet), validSet);
  assert.throws(() => validateResource3("materialSet", materialSet({
    floor: { wallTextureTransform: "grid-mirror" }
  })), /壁専用/);
  assert.throws(() => validateResource3("materialSet", materialSet({
    wall: { wallTextureTransform: "flip-x" }
  })), /grid-mirror/);
});

test("RF-02 all generated Fantasy material sets validate and registry preserves grid-mirror walls", async () => {
  const generatedRoot = path.join(ROOT, "generated", "fantasy-realms");
  const directories = await readdir(generatedRoot, { withFileTypes: true });
  const materialFiles = [];
  for (const directory of directories.filter(entry => entry.isDirectory())) {
    const materialPath = path.join(generatedRoot, directory.name, "visuals", "materials.json");
    try {
      await access(materialPath);
      materialFiles.push({ packId: directory.name, materialPath });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  assert.equal(materialFiles.length, REALMS.length);

  for (const { packId, materialPath } of materialFiles) {
    const definitions = JSON.parse(await readFile(materialPath, "utf8"));
    assert.ok(Array.isArray(definitions) && definitions.length > 0, packId);
    const definition = definitions[0];
    validateResource3("materialSet", definition, `${packId}.visuals.materials[0]`);

    const registry = new MaterialRegistry3();
    const setId = registry.register(packId, definition);
    const normalized = registry.getSet(setId);
    assert.ok(normalized.walls.length > 0, packId);
    assert.ok(normalized.walls.every(wall => wall.wallTextureTransform === "grid-mirror"), packId);
    assert.ok(normalized.floors.every(floor => floor.wallTextureTransform === null), packId);
  }
});

test("RF-02 current Fantasy packages pass; the Sunlands wall fails the old key contract", async () => {
  await withPngDecodeShim(async () => {
    const packIds = [...REALMS.map(realm => `fantasy-${realm.id}`), "fantasy-realms-core"];
    const legacyAllowedKeys = new Set(MATERIAL3_ALLOWED_KEYS.filter(key => key !== "wallTextureTransform"));

    for (const packId of packIds) {
      const entries = await folderEntries(path.join(ROOT, "generated", "fantasy-realms", packId));
      const packageBytes = deterministicStoredZip(entries);
      const file = {
        name: `${packId}.yuactionmod`,
        size: packageBytes.length,
        arrayBuffer: async () => packageBytes.buffer.slice(
          packageBytes.byteOffset,
          packageBytes.byteOffset + packageBytes.byteLength
        )
      };
      const pack = await inspectYuActionMod3(file, {
        allowLarge: true,
        deviceSupportsLargeImages: true
      });

      try {
        assert.equal(pack.id, packId);
        if (packId === "fantasy-sunlands") {
          const archivedMaterials = await pack.archive.readJson("visuals/materials.json");
          const reportedWall = archivedMaterials[0].walls[0];
          assert.equal(reportedWall.wallTextureTransform, "grid-mirror");
          assert.ok(pack.resources.get("materialSet").has(`${packId}:materials`));
          assert.throws(
            () => legacyMaterialKeyCheck(reportedWall, legacyAllowedKeys),
            /未対応フィールド: wallTextureTransform/
          );
        }
        if (packId === "fantasy-ruins") {
          const loadedSet = pack.resources.get("materialSet").get(`${packId}:materials`);
          assert.ok(loadedSet.walls.every(wall => wall.wallTextureTransform === "grid-mirror"));
        }
      } finally {
        disposeMod3Pack(pack);
      }
    }
  });
});
