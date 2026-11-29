import bundled from "../../assets/bundled-mods-index.json" with { type: "json" };
import mme from "../mme-release-candidates.generated.json" with { type: "json" };
import { FIXED_MAP_200_PACKS } from "../fixed-map-200-catalog.js";
import { LOCALES, SOURCE_LOCALE } from "./locales.js";
import { ltaGenerationNameCandidateEntries } from "./candidates/generation-names.js";
import { ltaFixedDescriptionCandidateEntries } from "./candidates/official-fixed-description.js";
import { ltaOfficialWorldCandidateEntries } from "./candidates/official-worlds.js";
import { officialDetailCaption } from "./official-detail-captions/index.js";
import { workshopAuthoredLabel } from "./workshop-catalog-labels.js";
import { workshopIdFallbackLabel } from "./official-workshop-id-labels.js";
import "./ja-official-fantasy-fixed-description.js";
import "./ja-official-fixed-description.js";

// These support packs are pinned by the managed distribution, which lists them
// outside the world index. Localizing the label never changes the archive.
const managedSupportPacks = [
  ["mega-mega-expansion-core", "101b0570392b04a47910305d08d18bb70be59012bbbd7be81f30355867a14b13"],
  ["mme-g14-w06-coast-v2", "fe3942ce7d741f05d9aa5a232a0773a124b3af8cf87454b1917c7ccd32962183"],
  ["mme-g20-w04-source-v1", "e994dd509b869976e500877d72ec5a486ab6f3d652b10ca6e3afc366dd185c75"],
  ["mme-g20-w06-geography-v1", "3d0f9421448249ac906b95915307cb2d7e3a4f1524c78648de02a7378124c14b"]
];

const officialArchives = new Set([
  ...bundled.packs.filter(pack => !pack.restoreOnly).map(pack => [pack.id, pack.sha256]),
  ...mme.worlds.map(world => [world.packageId, world.packageSha256]),
  ...managedSupportPacks
].map(([id, integrity]) => `${id}@${integrity}`));

function isOfficialArchive(pack) {
  return pack && officialArchives.has(`${pack.id}@${pack.integrity}`);
}

// Japanese source, then en, ko, zh-Hans, fr, es, de, pt-BR, ru, it.
const separateNames = new Map([
  ["core-visual-showcase", ["WorldGen コアビジュアル見本", "WorldGen Core Visual Showcase", "WorldGen 코어 비주얼 예제", "WorldGen 核心视觉示例", "Vitrine visuelle du noyau WorldGen", "Muestra visual del núcleo de WorldGen", "WorldGen-Kernvisualisierung", "Mostruário visual do núcleo WorldGen", "Демонстрация базовой графики WorldGen", "Vetrina visiva del nucleo WorldGen"]],
  ["fantasy-realms-core", ["Fantasy Realms 共通基盤", "Fantasy Realms Common Core", "Fantasy Realms 공통 코어", "Fantasy Realms 公共核心", "Noyau commun de Fantasy Realms", "Núcleo común de Fantasy Realms", "Gemeinsamer Kern von Fantasy Realms", "Núcleo comum de Fantasy Realms", "Общее ядро Fantasy Realms", "Nucleo comune di Fantasy Realms"]],
  ["fantasy-realms-golden-recipes", ["Fantasy Realms ゴールデンレシピ", "Fantasy Realms Golden Recipes", "Fantasy Realms 골든 레시피", "Fantasy Realms 黄金配方", "Recettes d’or de Fantasy Realms", "Recetas doradas de Fantasy Realms", "Goldene Rezepte von Fantasy Realms", "Receitas douradas de Fantasy Realms", "Золотые рецепты Fantasy Realms", "Ricette dorate di Fantasy Realms"]],
  ["fantasy-realms-worldgen-compositions", ["Fantasy Realms 複合領域レシピとワールド構成", "Fantasy Realms Cross-Realm Recipes and World Compositions", "Fantasy Realms 영역 조합 레시피와 세계 구성", "Fantasy Realms 跨领域配方与世界组合", "Recettes interroyaumes et compositions de Fantasy Realms", "Recetas entre reinos y composiciones de Fantasy Realms", "Reichsübergreifende Rezepte und Weltkompositionen für Fantasy Realms", "Receitas entre reinos e composições de Fantasy Realms", "Межмировые рецепты и композиции миров Fantasy Realms", "Ricette tra regni e composizioni di mondi di Fantasy Realms"]],
  ["mega-mega-expansion-core", ["Mega Mega Expansion 共通基盤", "Mega Mega Expansion Core", "Mega Mega Expansion 코어", "Mega Mega Expansion 核心", "Noyau Mega Mega Expansion", "Núcleo de Mega Mega Expansion", "Kern von Mega Mega Expansion", "Núcleo de Mega Mega Expansion", "Ядро Mega Mega Expansion", "Nucleo di Mega Mega Expansion"]],
  ["mme-g14-w06-coast-v2", ["G14B W06 内海の海岸（改訂版）", "G14B W06 explicit inland coast successor", "G14B W06 내해 해안 개정판", "G14B W06 内海海岸改订版", "G14B W06 Rivage de mer intérieure révisé", "G14B W06 Litoral de mar interior revisado", "G14B W06 Überarbeitete Binnenmeerküste", "G14B W06 Litoral de mar interior revisado", "G14B W06 Обновлённое побережье внутреннего моря", "G14B W06 Costa del mare interno rivista"]],
  ["mme-g20-w04-source-v1", ["G20B W04 範囲限定の Raw PL13", "G20B W04 genuine bounded Raw PL13", "G20B W04 범위 제한 Raw PL13", "G20B W04 限定范围的 Raw PL13", "G20B W04 Raw PL13 borné", "G20B W04 Raw PL13 acotado", "G20B W04 Begrenztes Raw PL13", "G20B W04 Raw PL13 com área delimitada", "G20B W04 Raw PL13 с ограниченной областью", "G20B W04 Raw PL13 circoscritto"]],
  ["mme-g20-w06-geography-v1", ["G20B W06 正式な G10 遊泳地形", "G20B W06 canonical G10 swimming geography", "G20B W06 정식 G10 수영 지형", "G20B W06 正式 G10 游泳地形", "G20B W06 Géographie de nage G10 canonique", "G20B W06 Geografía de nado G10 canónica", "G20B W06 Kanonische G10-Schwimmgeografie", "G20B W06 Geografia canônica G10 de natação", "G20B W06 Канонический рельеф G10 для плавания", "G20B W06 Geografia del nuoto G10 canonica"]],
  ["worldgen-biomes", ["WorldGen 4.0 バイオームとワールド構成ライブラリ", "WorldGen 4.0 Biome & World Architecture Library", "WorldGen 4.0 생물군계와 세계 구조 라이브러리", "WorldGen 4.0 生物群系与世界架构库", "Bibliothèque de biomes et de structures de monde WorldGen 4.0", "Biblioteca de biomas y estructuras de mundo de WorldGen 4.0", "Biom- und Weltstruktur-Bibliothek für WorldGen 4.0", "Biblioteca de biomas e arquitetura de mundos do WorldGen 4.0", "Библиотека биомов и структуры миров WorldGen 4.0", "Libreria di biomi e strutture dei mondi WorldGen 4.0"]],
  ["worldgen-research-algorithms", ["WorldGen 4.5 研究用アルゴリズム", "WorldGen 4.5 Research Algorithms", "WorldGen 4.5 연구용 알고리즘", "WorldGen 4.5 研究算法", "Algorithmes de recherche WorldGen 4.5", "Algoritmos de investigación de WorldGen 4.5", "Forschungsalgorithmen für WorldGen 4.5", "Algoritmos de pesquisa do WorldGen 4.5", "Исследовательские алгоритмы WorldGen 4.5", "Algoritmi di ricerca WorldGen 4.5"]],
  ["worldgen45-showcase", ["WorldGen 4.5 Gate N ワールド見本", "WorldGen 4.5 Gate N Showcase Worlds", "WorldGen 4.5 Gate N 세계 예제", "WorldGen 4.5 Gate N 示例世界", "Mondes de démonstration WorldGen 4.5 Gate N", "Mundos de muestra de WorldGen 4.5 Gate N", "Beispielwelten für WorldGen 4.5 Gate N", "Mundos de demonstração do WorldGen 4.5 Gate N", "Демонстрационные миры WorldGen 4.5 Gate N", "Mondi dimostrativi di WorldGen 4.5 Gate N"]],
  ["yu-standard-tiles", ["Yu 標準タイル", "Yu Standard Tiles", "Yu 표준 타일", "Yu 标准地块", "Tuiles standard Yu", "Baldosas estándar de Yu", "Yu-Standardkacheln", "Blocos padrão Yu", "Стандартные тайлы Yu", "Tessere standard Yu"]]
]);

const draftMarkers = ["配布対象外の草案", "NON-SHIPPING DRAFT", "배포 대상이 아닌 초안", "非发布草案", "Brouillon non destiné à la distribution", "Borrador no destinado a distribución", "Nicht zur Auslieferung bestimmter Entwurf", "Rascunho fora da distribuição", "Черновик, не предназначенный для выпуска", "Bozza non destinata alla distribuzione"];
const fixedThemes = new Map(FIXED_MAP_200_PACKS.map(pack => [pack.runtimePackId, pack]));
const mmeThemes = new Map(mme.worlds.map(world => [world.packageId, { id: world.category, sourceName: world.categoryNameJa }]));
const realms = new Map(bundled.packs.filter(pack => pack.id.startsWith("fantasy-") && !separateNames.has(pack.id))
  .map(pack => [pack.id, pack.id.slice("fantasy-".length)]));
const localizedNames = new Map();
const localizedDescriptions = new Map();
const fixedDescriptionKey = /^fixedMap\.([a-z0-9][a-z0-9_-]{0,63})\.description$/u;
const showcaseSceneNames = new Map([
  ["visualScene.showcase-neon.name", ["ネオンのサイバー空間（見本）", "Showcase Neon Cyber", "네온 사이버 공간 예제", "霓虹赛博场景示例", "Décor cyber aux néons", "Muestra de entorno ciber de neón", "Neon-Cyberkulisse (Beispiel)", "Mostruário de cenário cyber neon", "Киберпространство в неоне (пример)", "Esempio di scenario cyber al neon"]],
  ["visualScene.showcase-geometry.name", ["水晶の幾何学（見本）", "Showcase Crystal Geometry", "수정 기하학 예제", "水晶几何示例", "Exemple de géométrie cristalline", "Muestra de geometría cristalina", "Kristallgeometrie (Beispiel)", "Mostruário de geometria cristalina", "Геометрия кристаллов (пример)", "Esempio di geometria cristallina"]]
]);

function candidateNames(locale) {
  if (!localizedNames.has(locale)) {
    localizedNames.set(locale, new Map([
      ...ltaOfficialWorldCandidateEntries(locale),
      ...ltaGenerationNameCandidateEntries(locale).filter(([key]) => key.startsWith("generation-name.realm."))
    ]));
  }
  return localizedNames.get(locale);
}

export function officialModPackName(pack, locale) {
  if (!isOfficialArchive(pack)) return undefined;
  const column = LOCALES.findIndex(entry => entry.id === locale);
  if (column < 0) return undefined;
  const fixed = fixedThemes.get(pack.id);
  if (fixed) {
    const theme = locale === SOURCE_LOCALE ? fixed.nameJa : candidateNames(locale).get(`official-world.fixed-theme.${pack.id}`);
    if (!theme) return undefined;
    const title = `Fixed Map 200 ${fixed.authoringId} · ${theme}`;
    return fixed.authoringId === "FM20" ? `${title} (${draftMarkers[column]})` : title;
  }
  const category = mmeThemes.get(pack.id);
  if (category) {
    const theme = locale === SOURCE_LOCALE ? category.sourceName : candidateNames(locale).get(`official-world.mme-category.${category.id.toLowerCase()}`);
    return theme && `Mega Mega Expansion ${category.id} · ${theme}`;
  }
  const realm = realms.get(pack.id);
  if (realm && locale !== SOURCE_LOCALE) {
    const name = candidateNames(locale).get(`generation-name.realm.${realm}`);
    return name && `Fantasy Realms · ${name}`;
  }
  return separateNames.get(pack.id)?.[column];
}

export function officialModResourceText(pack, resourceKey, locale) {
  if (!isOfficialArchive(pack)) return undefined;
  const scene = pack.id === "core-visual-showcase" ? showcaseSceneNames.get(resourceKey) : undefined;
  if (scene) return scene[LOCALES.findIndex(entry => entry.id === locale)];
  const detail = officialDetailCaption(pack.id, resourceKey, locale);
  if (detail !== undefined) return detail;
  if (locale === SOURCE_LOCALE) return undefined;
  const localId = fixedDescriptionKey.exec(resourceKey)?.[1];
  if (!localId) return undefined;
  const theme = fixedThemes.get(pack.id);
  if (theme && !theme.maps.some(map => map.localId === localId)) return undefined;
  const key = theme ? `official-fixed-description.${localId}` : `official-fantasy-fixed-description.${pack.id}.${localId}`;
  if (!localizedDescriptions.has(locale)) {
    localizedDescriptions.set(locale, new Map(ltaFixedDescriptionCandidateEntries(locale)));
  }
  return localizedDescriptions.get(locale).get(key);
}

export function officialWorkshopIdLabel(pack, label, locale) {
  return isOfficialArchive(pack) ? workshopIdFallbackLabel(label, locale) : undefined;
}

export function officialWorkshopAuthoredLabel(pack, reference, original, locale) {
  if (!isOfficialArchive(pack)) return undefined;
  const resourceStart = reference.indexOf("/") + 1;
  return resourceStart && reference.startsWith(`${pack.id}:`, resourceStart)
    ? workshopAuthoredLabel(reference, original, locale) : undefined;
}
