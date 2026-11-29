// FM-10 design registry. FM10-02 is inherited (see ../design.mjs); the rest are generated.
import { readFileSync } from "node:fs";
import { layoutPath } from "../pack.mjs";
import { plazaSource } from "./plaza.mjs";
import { forgeSource } from "./forge.mjs";
import { arcanaSource } from "./arcana.mjs";
import { harborSource } from "./harbor.mjs";
import { mountainSource } from "./mountain.mjs";
import { lakesideSource } from "./lakeside.mjs";
import { elvenSource } from "./elven.mjs";
import { dwarvenSource } from "./dwarven.mjs";
import { postSource } from "./tradingpost.mjs";

export const INHERITED = Object.freeze(["fm10-02"]);

export const DESIGNS = [
  { id: "fm10-01", source: plazaSource },
  { id: "fm10-03", source: forgeSource },
  { id: "fm10-04", source: arcanaSource },
  { id: "fm10-05", source: harborSource },
  { id: "fm10-06", source: mountainSource },
  { id: "fm10-07", source: lakesideSource },
  { id: "fm10-08", source: elvenSource },
  { id: "fm10-09", source: dwarvenSource },
  { id: "fm10-10", source: postSource }
];

export const inheritedSource = id => JSON.parse(readFileSync(layoutPath(id), "utf8"));
