// FM-26 design registry: one entry per map, in catalog order.
import { academySource } from "./fm26-01-arcane-academy.mjs";
import { skyLibrarySource } from "./fm26-02-sky-library.mjs";
import { skyTempleSource } from "./fm26-03-sky-temple.mjs";
import { infernalPalaceSource } from "./fm26-04-infernal-palace.mjs";
import { frostPalaceSource } from "./fm26-05-frost-crystal-palace.mjs";
import { shadowCathedralSource } from "./fm26-06-shadow-cathedral.mjs";
import { spiritForestSource } from "./fm26-07-sylvan-spirit-forest.mjs";
import { forgeCitySource } from "./fm26-08-deepforge-city.mjs";
import { tidemireTempleSource } from "./fm26-09-tidemire-temple.mjs";
import { crownPalaceSource } from "./fm26-10-crown-palace.mjs";

export const DESIGNS = [
  { id: "fm26-01", source: academySource },
  { id: "fm26-02", source: skyLibrarySource },
  { id: "fm26-03", source: skyTempleSource },
  { id: "fm26-04", source: infernalPalaceSource },
  { id: "fm26-05", source: frostPalaceSource },
  { id: "fm26-06", source: shadowCathedralSource },
  { id: "fm26-07", source: spiritForestSource },
  { id: "fm26-08", source: forgeCitySource },
  { id: "fm26-09", source: tidemireTempleSource },
  { id: "fm26-10", source: crownPalaceSource }
];
