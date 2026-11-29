import { drawBlockDimBlocks } from "../blockdim-random.js";
import { makeBlockDimRecord, resolveBlockDimIndex } from "../blockdim-records.js";
import { BLOCK_SLOTS } from "../blockdim-screen.js";
import { CONFIG } from "../math.js";
import { composeBlockDimSpec } from "../mods.js";
import "./mode-messages.js";

export const BLOCK_DIM_PRACTICE_ID = "block-dim";
export const BLOCK_DIM_LESSON = Object.freeze({ id: BLOCK_DIM_PRACTICE_ID, titleKey: "tutorial.block-dim.title", articleId: "block-dim",
  steps: Object.freeze([Object.freeze({ id: "preview", action: "block-dim-preview" })]) });
const noRecords = Object.freeze([]);

export function createBlockDimPractice(catalog) {
  const entries = BLOCK_SLOTS.map(([slot]) => catalog?.[slot]);
  if (entries.some(rows => !rows?.length)) return null;
  const selection = { nested: 1, dimensionIndex: 0, block1Index: 0, block2Index: 0, block3Index: 0 };
  const model = { practice: true, catalog, selection, exploration: false, history: noRecords, bookmarks: noRecords, changed: false };

  function update() {
    const parts = entries.map((rows, index) => rows[selection[BLOCK_SLOTS[index][1]]]);
    model.spec = composeBlockDimSpec(...parts, selection.nested);
    model.seed = makeBlockDimRecord(catalog, selection, model.spec)?.seed;
  }
  update();
  function nested(value) {
    const next = Math.min(CONFIG.nestedMax, Math.max(1, Math.floor(Number(value) || 1)));
    model.changed ||= next !== selection.nested;
    selection.nested = next;
    update();
    return true;
  }
  return {
    model,
    nested,
    choose(slot, id, source) {
      const key = BLOCK_SLOTS.find(([name]) => name === slot)?.[1];
      if (!key) return false;
      const index = resolveBlockDimIndex(catalog[slot], id, source);
      if (index < 0) return false;
      model.changed ||= selection[key] !== index;
      selection[key] = index;
      update();
      return true;
    },
    reset(item, random = false) {
      if (item === 0) return nested(random ? 1 + Math.floor(Math.random() * CONFIG.nestedMax) : 1);
      const [slot, key] = BLOCK_SLOTS[item - 1] ?? [];
      if (!key) return false;
      const index = random ? Math.floor(Math.random() * catalog[slot].length) : 0;
      model.changed ||= selection[key] !== index;
      selection[key] = index;
      update();
      return true;
    },
    draw(options) {
      const draw = drawBlockDimBlocks(catalog, options);
      if (!draw.ok) return false;
      const { block1Index, block2Index, block3Index } = draw;
      const next = { block1Index, block2Index, block3Index };
      model.changed ||= Object.entries(next).some(([key, index]) => selection[key] !== index);
      Object.assign(selection, next);
      update();
      return true;
    }
  };
}
