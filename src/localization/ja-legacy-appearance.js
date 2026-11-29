import { getVisualTheme, VISUAL_THEMES } from "../visuals.js";
import { defineMessages, t } from "./index.js";

defineMessages("legacy-appearance", [
  ...VISUAL_THEMES.map(({ id, name }) => [`theme.${id}`, name]),
  ["preview", "{theme}／{style}"],
  ["style.geometry", "幾何学模様"],
  ["style.medieval-stone", "中世の石造り"],
  ["style.east-asian", "東アジア風"],
  ["style.forest", "森林"],
  ["style.wetland-fungal", "湿地とキノコ"],
  ["style.arid-frontier", "乾燥地の開拓地"],
  ["style.volcanic", "火山と溶岩"],
  ["style.waterways", "水路"],
  ["style.reef", "サンゴ礁"],
  ["style.ice-snow", "雪と氷"],
  ["style.city-cyber", "サイバー都市"],
  ["style.space-hologram", "宇宙とホログラム"],
  ["style.industrial", "工業施設"],
  ["style.lab-facility", "研究施設"],
  ["style.dream-festival", "夢の祭り"],
  ["style.crystal-geometric", "結晶と幾何学模様"],
  ["style.horror", "ホラー"],
  ["style.cosmic-abyss", "宇宙の深淵"],
  ["style.corruption-organic", "有機物の侵食"]
]);

export function legacyThemeLabel(theme, translate = t) {
  return VISUAL_THEMES.includes(theme) ? translate(`legacy-appearance.theme.${theme.id}`) : theme.name;
}

export function legacyAppearanceLabel({ baseThemeId, stylePreset }, fallbackTheme, translate = t) {
  return translate("legacy-appearance.preview", {
    theme: legacyThemeLabel(getVisualTheme(baseThemeId ?? fallbackTheme), translate),
    style: translate(`legacy-appearance.style.${stylePreset}`)
  });
}
