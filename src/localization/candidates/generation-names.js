import { biomeNameTable } from "./generation-biomes.js";
import { kernelNameTable, pipelineNameTable } from "./generation-research.js";
import { worldNameTables } from "./generation-worlds.js";

const locales = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];

function readNames(group, table) {
  const prefix = group ? `generation-name.${group}.` : "generation-name.";
  return table.trim().split("\n").map(line => {
    const [id, ...names] = line.split("|");
    if (!id || names.length !== locales.length || names.some(name => !name)) {
      throw new TypeError(`Incomplete generation name: ${prefix}${id}`);
    }
    return [prefix + id, names];
  });
}

const names = [
  ...readNames("biome", biomeNameTable),
  ...readNames("kernel", kernelNameTable),
  ...readNames("pipeline", pipelineNameTable),
  ...Object.entries(worldNameTables).flatMap(([group, table]) => readNames(group, table)),
  ...readNames("builtin", `
field|Field|들판|原野|Plaine|Campo|Feld|Campo|Открытая местность|Campo
grid|Grid plots|격자 구획|网格区域|Parcelles en grille|Parcelas en cuadrícula|Rasterparzellen|Lotes em grade|Участки по сетке|Lotti a griglia
open-space|Great hall|큰 홀|大厅|Grande salle|Gran salón|Große Halle|Salão amplo|Большой зал|Salone
cave|Cave|동굴|洞穴|Grotte|Cueva|Höhle|Caverna|Пещера|Grotta
maze|Maze|미로|迷宫|Labyrinthe|Laberinto|Labyrinth|Labirinto|Лабиринт|Labirinto
imperfect-maze|Imperfect maze|불완전 미로|不完美迷宫|Labyrinthe imparfait|Laberinto imperfecto|Unvollkommenes Labyrinth|Labirinto imperfeito|Неполный лабиринт|Labirinto imperfetto
rooms|Connected rooms|연결된 방|相连房间|Salles reliées|Salas conectadas|Verbundene Räume|Salas interligadas|Связанные комнаты|Stanze collegate
single-room|Single large room|넓은 방 하나|单一大房间|Salle unique|Una sala amplia|Ein großer Raum|Uma sala ampla|Одна большая комната|Un’unica stanza ampia
circle|Circular area|원형 구역|圆形区域|Zone circulaire|Zona circular|Kreisförmiges Gebiet|Área circular|Круглая область|Area circolare
narrow-maze|Narrow maze|좁은 길 미로|窄道迷宫|Labyrinthe étroit|Laberinto estrecho|Enges Labyrinth|Labirinto estreito|Лабиринт с узкими проходами|Labirinto stretto
wide-maze|Wide maze|넓은 길 미로|宽道迷宫|Labyrinthe large|Laberinto ancho|Breites Labyrinth|Labirinto largo|Лабиринт с широкими проходами|Labirinto ampio
snake|Winding corridor|굽이치는 회랑|蜿蜒走廊|Couloir sinueux|Pasillo sinuoso|Gewundener Gang|Corredor sinuoso|Извилистый коридор|Corridoio tortuoso
mixed|Mixed layout|혼합형|混合布局|Disposition mixte|Diseño mixto|Gemischte Anordnung|Disposição mista|Смешанная планировка|Disposizione mista
circle-rooms|Ring of rooms|고리형 방 무리|环状房间群|Anneau de salles|Anillo de salas|Ring aus Räumen|Anel de salas|Кольцо комнат|Anello di stanze
`),
  ...readNames("theme", `
organic|Organic terrain|유기 지형|有机地形|Terrain organique|Terreno orgánico|Organisches Gelände|Terreno orgânico|Органический рельеф|Terreno organico
industrial|Industrial zone|공업 지대|工业区|Zone industrielle|Zona industrial|Industriegebiet|Zona industrial|Промышленная зона|Zona industriale
crystal|Crystal zone|수정 지대|水晶地带|Zone cristalline|Zona de cristales|Kristallgebiet|Zona de cristais|Кристальная зона|Zona cristallina
abstract|Abstract space|추상 공간|抽象空间|Espace abstrait|Espacio abstracto|Abstrakter Raum|Espaço abstrato|Абстрактное пространство|Spazio astratto
liminal|Liminal space|경계 공간|阈限空间|Espace liminal|Espacio liminal|Liminaler Raum|Espaço liminar|Лиминальное пространство|Spazio liminale
void|Void|공허|虚空|Vide|Vacío|Leere|Vazio|Пустота|Vuoto
skyland|Skylands|하늘 지대|空中地带|Terres célestes|Tierras celestes|Himmelslande|Terras celestes|Небесные земли|Terre celesti
delta|River delta|삼각주|河口三角洲|Delta fluvial|Delta fluvial|Flussdelta|Delta fluvial|Дельта реки|Delta fluviale
megastructure|Megastructure|거대 구조물|巨型结构|Mégastructure|Megaestructura|Megastruktur|Megaestrutura|Мегаструктура|Megastruttura
strata|Layered terrain|층상 지형|层状地形|Terrain stratifié|Terreno estratificado|Geschichtetes Gelände|Terreno estratificado|Слоистый рельеф|Terreno stratificato
fractal|Fractal terrain|프랙털 지형|分形地形|Terrain fractal|Terreno fractal|Fraktales Gelände|Terreno fractal|Фрактальный рельеф|Terreno frattale
infrastructure|Infrastructure|기반 시설|基础设施|Infrastructure|Infraestructura|Infrastruktur|Infraestrutura|Инфраструктура|Infrastrutture
`),
  ...readNames("shape", `
seed|Seed region|원형 지대|原型地带|Région d’origine|Región de origen|Ursprungsregion|Região de origem|Исходная область|Regione d’origine
braid|Braided paths|얽힌 길|交织小径|Sentiers entrelacés|Senderos entrelazados|Verflochtene Wege|Trilhas entrelaçadas|Переплетённые тропы|Sentieri intrecciati
nexus|Junction|결절점|枢纽|Nœud|Nexo|Knotenpunkt|Nexo|Узел|Nodo
terraces|Terraces|단구|阶地|Terrasses|Terrazas|Terrassen|Terraços|Террасы|Terrazze
labyrinth|Labyrinth|미궁|迷宫|Labyrinthe|Laberinto|Labyrinth|Labirinto|Лабиринт|Labirinto
frontier|Frontier|변방|边疆|Frontière|Frontera|Grenzland|Fronteira|Пограничье|Frontiera
rings|Ring zone|고리 지대|环形地带|Zone annulaire|Zona anular|Ringgebiet|Zona anelar|Кольцевая зона|Zona anulare
spines|Main routes|주축로|主干道|Axes principaux|Rutas principales|Hauptachsen|Rotas principais|Основные пути|Vie principali
clusters|Clusters|밀집 지대|聚集地|Grappes|Agrupaciones|Gruppen|Agrupamentos|Скопления|Raggruppamenti
corridors|Corridors|회랑|长廊|Couloirs|Corredores|Korridore|Corredores|Коридоры|Corridoi
basins|Basins|분지군|盆地群|Bassins|Cuencas|Becken|Bacias|Котловины|Bacini
confluence|Confluence|합류 지대|汇流区|Confluence|Confluencia|Zusammenfluss|Confluência|Слияние|Confluenza
`),
  ...readNames("realm", `
sylvan|Verdant Faerie Realm|푸른 요정계|翠绿妖精境|Royaume féerique verdoyant|Reino feérico esmeralda|Grünes Feenreich|Reino Verde das Fadas|Изумрудный край фей|Verde reame delle fate
crown|Crown Kingdoms|왕관 제국|王冠诸国|Royaumes de la Couronne|Reinos de la Corona|Königreiche der Krone|Reinos da Coroa|Королевства Короны|Regni della Corona
arcane|Arcane Artifice Realm|마도 기계계|魔导机巧境|Domaine des machines arcanes|Dominio de ingenios arcanos|Reich arkaner Mechanik|Reino dos Engenhos Arcanos|Край магических машин|Reame dei congegni arcani
celestial|Celestial Sanctum|천상의 성역|天界圣域|Sanctuaire céleste|Santuario celestial|Himmlisches Heiligtum|Santuário Celestial|Небесное святилище|Santuario celeste
sunlands|Golden Desert Realm|황금 사막계|金沙之境|Royaume des sables d’or|Reino de las arenas doradas|Reich der goldenen Wüste|Reino do Deserto Dourado|Край золотых песков|Reame delle sabbie dorate
jade|Eastern Dragon Veins|동방 용맥계|东方龙脉境|Veines du dragon d’Orient|Venas del dragón oriental|Östliche Drachenadern|Veios do Dragão Oriental|Восточные жилы дракона|Vene del drago d’Oriente
frost|Frost Giant Realm|서리 거인계|霜原巨人境|Royaume des géants du givre|Reino de los gigantes de escarcha|Reich der Frostriesen|Reino dos Gigantes de Gelo|Край морозных великанов|Reame dei giganti del gelo
deepforge|Mountain Forge Realm|산중 대장간계|深山锻炉境|Royaume des forges de montagne|Reino de las fraguas de montaña|Reich der Bergschmieden|Reino das Forjas da Montanha|Край горных кузниц|Reame delle forge montane
tidemire|Tidal Marsh Realm|조수 습지계|潮海沼泽境|Royaume des marais à marée|Reino de las marismas|Reich der Gezeitensümpfe|Reino dos Pântanos de Maré|Край приливных болот|Reame delle paludi tidali
ruins|Ancient Ruined Realm|고대 폐도계|古都遗迹境|Royaume des cités antiques en ruine|Reino de las ciudades antiguas en ruinas|Reich der alten Ruinenstädte|Reino das Cidades Antigas em Ruínas|Край древних городов-руин|Reame delle antiche città in rovina
shadow|Shadowland of the Dead|그림자 사령계|暗夜亡灵境|Domaine ténébreux des morts|Dominio umbrío de los muertos|Schattenreich der Toten|Reino Sombrio dos Mortos|Теневой край мёртвых|Reame d’ombra dei morti
infernal|Infernal Void|업화의 공허|业火虚空境|Vide infernal|Vacío infernal|Infernale Leere|Vazio Infernal|Адская пустота|Vuoto infernale
`),
  ...readNames("", `
theme-shape|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}|{theme} · {shape}
realm-variant|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}|{realm} · {variant}
realm-confluence|Confluence of {first} and {second}|{first}와 {second}의 합류 지대|{first}与{second}的汇流区|Confluence de {first} et {second}|Confluencia de {first} y {second}|Zusammenfluss von {first} und {second}|Confluência de {first} e {second}|Слияние {first} и {second}|Confluenza di {first} e {second}
outer-world|Outer Realms · {style}|외곽 세계 · {style}|外缘诸界 · {style}|Mondes extérieurs · {style}|Mundos exteriores · {style}|Äußere Welten · {style}|Mundos exteriores · {style}|Внешние миры · {style}|Mondi esterni · {style}
inner-world|Journey through the Realms · {style}|세계 순례 · {style}|诸界巡游 · {style}|Voyage entre les mondes · {style}|Viaje por los reinos · {style}|Reise durch die Welten · {style}|Jornada pelos mundos · {style}|Путешествие по мирам · {style}|Viaggio tra i mondi · {style}
adjusted|{name} (adjusted)|{name}(조정판)|{name}（调整版）|{name} (ajusté)|{name} (ajustado)|{name} (angepasst)|{name} (ajustado)|{name} (с корректировкой)|{name} (adattato)
core-showcase|Standard Tile Showcase|표준 타일 전시장|标准图块展示区|Vitrine des tuiles standard|Muestra de mosaicos estándar|Ausstellung der Standardkacheln|Mostra de pisos padrão|Витрина стандартных тайлов|Vetrina delle tessere standard
`),
];

export function ltaGenerationNameCandidateEntries(locale) {
  const index = locales.indexOf(locale);
  return index < 0 ? [] : names.map(([key, translations]) => [key, translations[index]]);
}
