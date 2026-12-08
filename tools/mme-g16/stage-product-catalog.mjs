// Stage, or verify, the shipped MME distribution catalog.
//
// The expanded catalog (144 Worlds / ~322 MB) is a build product of the
// authenticated gzip original (distribution/mme/archives/catalog.json.gz,
// ~43 MB). It is not tracked in Git: a 322 MB blob exceeds the GitHub file size
// limit, and the repository already tracks the compressed originals plus their
// manifest. This tool is the only writer, and it never regenerates a World: the
// bytes it writes are exactly the authenticated original's.
//
// Usage:
//   node tools/mme-g16/stage-product-catalog.mjs           # stage (idempotent)
//   node tools/mme-g16/stage-product-catalog.mjs --check   # verify only, exit 1 on mismatch
//   node tools/mme-g16/stage-product-catalog.mjs --root=<tree>
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertProductCatalogAuthority, stageProductCatalog } from "./distribution-authority.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invoked) {
  try {
    const argv = process.argv.slice(2);
    const check = argv.includes("--check");
    const rootArg = argv.find(arg => arg.startsWith("--root="));
    const unknown = argv.filter(arg => arg !== "--check" && !arg.startsWith("--root="));
    if (unknown.length) throw new Error(`Unknown argument(s): ${unknown.join(", ")}`);
    const root = rootArg ? path.resolve(rootArg.slice("--root=".length)) : ROOT;
    if (check) {
      const verified = await assertProductCatalogAuthority({ root, require: true });
      console.log(JSON.stringify({ mode: "--check", ...verified }, null, 2));
    } else {
      const staged = await stageProductCatalog({ root, log: message => console.log(message) });
      const verified = await assertProductCatalogAuthority({ root, require: true });
      console.log(JSON.stringify({ mode: "--stage", ...staged, verified: verified.status, verifiedWorlds: verified.worlds }, null, 2));
    }
  } catch (error) {
    console.error(error?.message || error);
    process.exitCode = 1;
  }
}
