import test from "node:test";
import assert from "node:assert/strict";
import { effectMenuLayout, effectMenuRows, effectNumericField, effectRowPatch, effectRowValue } from "../src/audio3/music-effects-menu.js";
import { createDefaultMusicEffects, normalizeMusicEffects } from "../src/audio3/music-effects-config.js";
import { mergeMusicSettings } from "../src/audio3/music-effects-edit.js";
import { hitRect } from "../src/pause-layout.js";

const pages = ["music-eq", "music-deesser", "music-loudness"];
test("basic choices lead to all advanced rows; touch and focus resolve the same rectangle", () => {
  const settings = normalizeMusicEffects(createDefaultMusicEffects());
  for (const page of pages) {
    const basic = effectMenuRows(page);
    const detail = effectMenuRows(page, true);
    assert.ok(basic.length < detail.length);
    for (const id of ["detail", "apply", "cancel"]) assert.ok(basic.some(row => row.id === id));
    assert.ok(basic.every(row => detail.some(advanced => advanced.id === row.id)));
    for (const cssHeight of [360, 720]) {
      for (const [index, row] of detail.entries()) {
        const { visible } = effectMenuLayout(page, detail, index, cssHeight);
        const rect = visible.find(value => value.index === index);
        assert.ok(visible.every((row, i) => !i || (row.x === visible[i - 1].x && row.y >= visible[i - 1].y + visible[i - 1].h)));
        assert.ok(rect && rect.h * cssHeight / 720 >= 44);
        assert.equal(hitRect(visible, rect.x + rect.w / 2, rect.y + rect.h / 2)?.id, row.id);
        assert.equal(typeof effectRowValue(row, settings, 0), "string");
        if (row.section) assert.ok(effectRowPatch(row, settings, 0, 1, "normal"));
      }
    }
  }
});

test("the sixteenth parametric selection uses its own filter/gain without touching the graphic surface", () => {
  const settings = normalizeMusicEffects({ ...createDefaultMusicEffects(), eq: { mode: "parametric" } });
  const gain = effectMenuRows("music-eq", true).find(row => row.id === "band.gainDb");
  const edit = effectRowPatch(gain, settings, 15, 1, "normal");
  assert.equal(edit.eq.bands.length, 16);
  assert.ok(edit.eq.bands[15].gainDb > settings.eq.bands[15].gainDb);
  assert.equal(15, settings.eq.graphic.bands.length);
  assert.deepEqual(edit.eq.bands.slice(0, 15), settings.eq.bands.slice(0, 15));
});

test("each editable effect value shares the bound and directional adjustment used by its menu row", () => {
  const settings = normalizeMusicEffects(createDefaultMusicEffects());
  for (const page of pages) {
    for (const row of effectMenuRows(page, true)) {
      const target = row.section === "band" ? settings.eq.bands[0] : settings[row.section];
      const value = target?.[row.field];
      const field = effectNumericField(row, settings);
      if (typeof value !== "number") {
        assert.equal(field, null, row.id);
        continue;
      }
      assert.ok(field.allowDecimal && field.fineStep > 0 && field.coarseStep > 0, row.id);
      assert.ok(field.value >= field.minimum && field.value <= field.maximum, row.id);
      assert.equal(field.patch(field.value), null, row.id);
      assert.equal(field.patch(field.minimum - 1), null, row.id);
      assert.equal(field.patch(field.maximum + 1), null, row.id);
      assert.equal(field.patch(NaN), null, row.id);
      for (const direction of [-1, 1]) {
        const next = field.adjust(field.value, direction, "coarse");
        assert.ok(direction * (next - field.value) >= 0, row.id);
        const stepped = effectRowPatch(row, settings, 0, direction, "coarse");
        if (next === field.value) {
          const updated = row.section === "band" ? stepped.eq.bands[0] : stepped[row.section];
          assert.equal(updated[row.field], value, row.id);
        } else {
          assert.deepEqual(field.patch(next), stepped, row.id);
        }
      }
    }
  }
});

test("direct entry preserves fraction, sign, percentage units and the other EQ surface", () => {
  const settings = normalizeMusicEffects({
    effectsVersion: 3,
    eq: { mode: "parametric", bands: [{ q: 1.452719, gainDb: 2 }] },
    leveler: { strength: 0.29 }
  });
  const descriptor = (page, id, band = 0) => effectNumericField(
    effectMenuRows(page, true).find(row => row.id === id), settings, band
  );
  const q = descriptor("music-eq", "band.q");
  assert.equal(q.value, 1.452719);
  assert.equal(q.patch(q.value), null);
  const adjusted = normalizeMusicEffects(mergeMusicSettings(settings, q.patch(1.45)));
  assert.equal(adjusted.eq.parametric.bands[0].q, 1.45);
  assert.equal(adjusted.eq.parametric.bands[0].gainDb, 2);
  assert.deepEqual(adjusted.eq.graphic, settings.eq.graphic);
  assert.deepEqual(descriptor("music-deesser", "deEsser.thresholdDb").patch(-18.5), { deEsser: { thresholdDb: -18.5 } });
  const strength = descriptor("music-loudness", "leveler.strength");
  assert.equal(strength.value, 29);
  assert.equal(strength.unit, "%");
  assert.equal(strength.maximum, 100);
  assert.deepEqual(strength.patch(37.25), { leveler: { strength: 0.3725 } });
  const unsupportedBand = normalizeMusicEffects({
    effectsVersion: 3, eq: { mode: "parametric", bands: [{ type: "lowpass" }] }
  });
  const gain = effectMenuRows("music-eq", true).find(row => row.id === "band.gainDb");
  assert.equal(effectNumericField(gain, unsupportedBand), null);
  assert.equal(effectRowPatch(gain, unsupportedBand, 0, 1, "normal"), null);
});
