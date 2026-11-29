import release from "../mme-release-candidates.generated.json" with { type: "json" };
import overlays from "../mme-current-overlays.generated.json" with { type: "json" };
import { names01To02 } from "./mme-floor-chapter-names/names-01-02.js";
import { names03To05 } from "./mme-floor-chapter-names/names-03-05.js";
import { names06To08 } from "./mme-floor-chapter-names/names-06-08.js";
import { names09To11 } from "./mme-floor-chapter-names/names-09-11.js";
import { names12To14 } from "./mme-floor-chapter-names/names-12-14.js";
import { names15To17 } from "./mme-floor-chapter-names/names-15-17.js";
import { names18To19And24 } from "./mme-floor-chapter-names/names-18-19-24.js";
import { names20 } from "./mme-floor-chapter-names/names-20.js";
import { names21To23 } from "./mme-floor-chapter-names/names-21-23.js";

const translatedLocales = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
const currentWorlds = new Map(release.worlds.map(world => [world.logicalWorldId, world]));
const chapters = new Map();
for (const table of [names01To02, names03To05, names06To08, names09To11, names12To14, names15To17, names18To19And24, names20, names21To23]) {
  for (const line of table.trim().split("\n")) {
    const [key, sourceLabel, japaneseName, ...labels] = line.split("|");
    if (chapters.has(key) || !sourceLabel?.trim() || labels.length !== translatedLocales.length || labels.some(label => !label.trim())) {
      throw new TypeError(`Incomplete MME chapter name row: ${key}`);
    }
    const translations = Object.fromEntries(translatedLocales.map((locale, index) => [locale, labels[index]]));
    const variants = Object.freeze({ ja: japaneseName || sourceLabel, ...translations });
    chapters.set(key, { sourceLabel, variants });
  }
}

export function isOfficialMmeFloorIdentity(identity) {
  const world = currentWorlds.get(identity?.logicalWorldId);
  if (!world || world.packageId !== identity.packageId) return false;
  if (world.compiledDescriptorSha256 === identity.compiledDescriptorSha256) return true;
  // Current-playable launches may use an authenticated overlay of the same release World.
  const overlay = overlays.artifacts[world.logicalWorldId];
  return overlays.releaseId === release.source.releaseId
    && overlay?.sourceCompiledSha256 === world.compiledDescriptorSha256
    && overlay.row.artifact.provenance.compiledDescriptorSha256 === identity.compiledDescriptorSha256;
}

export function mmeFloorChapterNameVariants(worldId, floor, sourceLabel) {
  const chapter = chapters.get(`${worldId}/${floor}`);
  return chapter && chapter.sourceLabel === sourceLabel ? chapter.variants : undefined;
}
