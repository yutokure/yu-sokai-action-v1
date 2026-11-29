import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateTileAtlasRegistry } from "./tile-atlas-policy.mjs";

export async function validateRegisteredTileAtlases(options = {}) {
  return validateTileAtlasRegistry(options);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const release = process.argv.includes("--release");
  const result = await validateRegisteredTileAtlases({ release });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}
