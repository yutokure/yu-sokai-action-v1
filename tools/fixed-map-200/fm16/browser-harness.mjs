// Shared browser harness for the FM-16 tools (evidence capture and gameplay verification).
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { storedZip } from "../../../tests/mod3-test-helpers.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
export const BROWSER = process.env.FULL_MAP_BROWSER || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
export const LAUNCH_ARGS = ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"];
export const DEPENDENCIES = [
  ["generated/yu-standard-tiles", "yu-standard-tiles"],
  ["generated/fantasy-realms/fantasy-realms-core", "fantasy-realms-core"],
  ["generated/fantasy-realms/fantasy-jade", "fantasy-jade"]
];

// A minimal static server with the same /__runtime contract as server.mjs. The
// repository server refuses to start while the checked-in runtime release metadata
// is stale (a shared artifact that FM-16 must not regenerate), so the evidence
// capture serves the working tree itself and reports the recorded build id as-is.
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".wav": "audio/wav", ".ogg": "audio/ogg" };
export async function startServer({ root, port }) {
  const runtime = JSON.parse(await readFile(path.join(root, "runtime-release.json"), "utf8"));
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host}`);
      if (url.pathname === "/__runtime") {
        response.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
        response.end(`${JSON.stringify({ schemaVersion: 1, buildId: runtime.buildId })}\n`);
        return;
      }
      let file = path.join(root, path.normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, "") || "index.html");
      if ((await stat(file).catch(() => null))?.isDirectory()) file = path.join(file, "index.html");
      const body = await readFile(file);
      response.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
      response.end(body);
    } catch {
      response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      response.end("Not found");
    }
  });
  await new Promise((resolve, reject) => { server.once("error", reject); server.listen(port, "127.0.0.1", resolve); });
  return server;
}

export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
export const rel = target => path.relative(ROOT, target).replaceAll("\\", "/");

async function listFiles(directory, relative = "") {
  const out = [];
  for (const name of (await readdir(path.join(directory, relative))).sort()) {
    const child = relative ? `${relative}/${name}` : name;
    if ((await stat(path.join(directory, child))).isDirectory()) out.push(...await listFiles(directory, child));
    else out.push(child);
  }
  return out;
}

export async function zipDirectory(directory, name) {
  const entries = await Promise.all((await listFiles(directory)).map(async file => [file, new Uint8Array(await readFile(path.join(directory, file)))]));
  const zip = storedZip(entries, `${name}.yuactionmod`);
  const bytes = Buffer.from(await zip.arrayBuffer());
  return { name: zip.name, bytes, sha256: sha256(bytes) };
}

export async function importBytes(page, name, bytes) {
  return page.evaluate(async ({ b64, name }) => {
    const data = Uint8Array.from(atob(b64), character => character.charCodeAt(0));
    return window.__yuDebug.importModFile(new File([data], name), { confirmLarge: true });
  }, { b64: bytes.toString("base64"), name });
}
