import { LOCALES } from "../locales.js";
import { captions as part1 } from "./part-1.js";
import { captions as part2 } from "./part-2.js";
import { captions as part3 } from "./part-3.js";
import { captions as part4 } from "./part-4.js";
import { captions as part5 } from "./part-5.js";
import { captions as part6 } from "./part-6.js";

const byAddon = new Map();
const localeColumn = new Map(LOCALES.map(({ id }, column) => [id, column]));
for (const rows of [part1, part2, part3, part4, part5, part6]) {
  for (const [addonId, id, source, ...texts] of rows) {
    if (!byAddon.has(addonId)) byAddon.set(addonId, new Map());
    const entries = byAddon.get(addonId);
    if (entries.has(id) || !source.trim() || texts.length !== LOCALES.length || texts.some(text => !text.trim())) {
      throw new TypeError(`Invalid bundled legacy caption: ${addonId}:${id}`);
    }
    entries.set(id, { source: source.trim(), texts });
  }
}

export function legacyGenerationCaption(addonId, id, source, locale) {
  const caption = byAddon.get(addonId)?.get(id);
  return caption?.source === source ? caption?.texts[localeColumn.get(locale)] : undefined;
}
