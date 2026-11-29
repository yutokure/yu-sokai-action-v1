import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { ltaCandidateEntries } from "../../src/localization/candidates/index.js";
import { createLocalization, PUBLISHED_LOCALES, SOURCE_LOCALE } from "../../src/localization/index.js";
import "../../src/tutorial/messages.js";
import "../../src/tutorial/mode-messages.js";
import "../../src/guide/ja-guide.js";
import "../../src/learning/messages.js";
import "../../src/mods3/display-translations.js";

const source = new URL("../../src/localization/", import.meta.url);
const output = new URL("published/", source);
const args = process.argv.slice(2);
assert.ok(args.length === 0 || args.length === 1 && args[0] === "--check", "Use --check to verify the committed shards");

for (const name of (await readdir(source)).filter(name => /^ja-.*\.js$/u.test(name))) {
  await import(new URL(name, source));
}

const localization = createLocalization({ preview: true, strict: true });
const dictionaries = PUBLISHED_LOCALES.filter(({ id }) => id !== SOURCE_LOCALE).map(({ id }) => {
  const entries = ltaCandidateEntries(id);
  assert.ok(entries.length, `No candidate entries for ${id}`);
  assert.ok(localization.setLocale(id, { entries }), `Invalid candidate entries for ${id}`);
  return {
    path: new URL(`${id}.json`, output),
    content: `{"locale":${JSON.stringify(id)},"entryCount":${entries.length},"entries":[\n${entries.map(entry => JSON.stringify(entry)).join(",\n")}\n]}\n`
  };
});

if (args.length === 0) await mkdir(output, { recursive: true });
for (const { path, content } of dictionaries) {
  if (args.length === 0) await writeFile(path, content);
  else if ((await readFile(path, "utf8")).replaceAll("\r\n", "\n") !== content) {
    throw new Error(`Regenerate stale published dictionary: ${path.pathname}`);
  }
}
