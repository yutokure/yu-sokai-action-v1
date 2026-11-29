import { fixedMapRows10To14 } from "./official-fixed-maps-10-14.js";
import { fixedMapRows15To19 } from "./official-fixed-maps-15-19.js";
import { fixedMapRows20To24 } from "./official-fixed-maps-20-24.js";
import { fixedMapRows25To29 } from "./official-fixed-maps-25-29.js";

const languages = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];

// Columns follow the locale registry. Keys are stable catalog identifiers.
const categories = [
  ["t01", "Nature", "자연", "自然", "Nature", "Naturaleza", "Natur", "Natureza", "Природа", "Natura"],
  ["t02", "World Trees and Giant Nature", "세계수와 거대 자연", "世界树与巨型自然景观", "Arbres-mondes et nature géante", "Árboles del mundo y naturaleza gigante", "Weltenbäume und riesenhafte Natur", "Árvores do mundo e natureza gigante", "Мировые деревья и природа гигантов", "Alberi del mondo e natura gigante"],
  ["t03", "Myths and Folklore", "신화와 전승", "神话与传说", "Mythes et légendes", "Mitos y leyendas", "Mythen und Sagen", "Mitos e lendas", "Мифы и предания", "Miti e leggende"],
  ["t04", "Fairy Tales and Toys", "동화와 장난감", "童话与玩具", "Contes et jouets", "Cuentos y juguetes", "Märchen und Spielzeug", "Contos de fadas e brinquedos", "Сказки и игрушки", "Fiabe e giocattoli"],
  ["t05", "Everyday Landscapes of Japan", "일본의 생활 지리", "日本生活风貌", "Paysages du quotidien japonais", "Paisajes de la vida cotidiana de Japón", "Japanische Alltagslandschaften", "Paisagens do cotidiano japonês", "Повседневные пейзажи Японии", "Paesaggi della vita quotidiana giapponese"],
  ["t06", "Regional Cultural Landscapes", "지역 문화와 생활 경관", "地域文化与生活景观", "Paysages de vie et cultures régionales", "Paisajes cotidianos de culturas regionales", "Regionale Kulturlandschaften", "Paisagens do cotidiano de culturas regionais", "Ландшафты местных культур", "Paesaggi della vita nelle culture regionali"],
  ["t07", "Historic Landscapes", "역사 경관", "历史景观", "Paysages historiques", "Paisajes históricos", "Historische Landschaften", "Paisagens históricas", "Исторические ландшафты", "Paesaggi storici"],
  ["t08", "Modern Cities", "현대 도시", "现代城市", "Villes modernes", "Ciudades modernas", "Moderne Städte", "Cidades modernas", "Современные города", "Città moderne"],
  ["t09", "Modern Building Interiors", "현대 시설 내부", "现代设施内部", "Intérieurs de bâtiments modernes", "Interiores de instalaciones modernas", "Innenräume moderner Einrichtungen", "Interiores de instalações modernas", "Интерьеры современных зданий", "Interni di edifici moderni"],
  ["t10", "Large-Scale Infrastructure", "대규모 인프라", "大型基础设施", "Infrastructures de grande envergure", "Infraestructuras a gran escala", "Großinfrastruktur", "Infraestruturas de grande porte", "Крупная инфраструктура", "Grandi infrastrutture"],
  ["t11", "Oceans and Seabeds", "바다와 해저", "海洋与海底", "Océans et fonds marins", "Océanos y fondos marinos", "Ozeane und Meeresböden", "Oceanos e fundos marinhos", "Океаны и морское дно", "Oceani e fondali"],
  ["t12", "Underground", "지하", "地下", "Souterrains", "Mundo subterráneo", "Unter der Erde", "Subterrâneo", "Подземный мир", "Sottosuolo"],
  ["t13", "Sky and Cloudscapes", "하늘과 구름 위", "天空与云端", "Ciel et terres au-dessus des nuages", "Cielos y parajes sobre las nubes", "Himmel und Wolkenwelten", "Céus e terras sobre as nuvens", "Небо и земли над облаками", "Cieli e terre sopra le nuvole"],
  ["t14", "Extreme Terrain", "극한 지형", "极端地形", "Terrains extrêmes", "Terrenos extremos", "Extremes Gelände", "Terrenos extremos", "Экстремальный рельеф", "Terreni estremi"],
  ["t15", "Weather and Environmental Phenomena", "날씨와 환경 현상", "天气与环境现象", "Météo et phénomènes naturels", "Clima y fenómenos ambientales", "Wetter und Umweltphänomene", "Clima e fenômenos ambientais", "Погода и природные явления", "Meteo e fenomeni ambientali"],
  ["t16", "After the Collapse and Abandoned Places", "붕괴 이후와 버려진 풍경", "崩塌之后与废弃景观", "Après l’effondrement et lieux abandonnés", "Tras el colapso y lugares abandonados", "Nach dem Zusammenbruch und verlassene Orte", "Pós-colapso e lugares abandonados", "После краха и заброшенные места", "Dopo il crollo e luoghi abbandonati"],
  ["t17", "Planets and Space", "행성과 우주", "行星与太空", "Planètes et espace", "Planetas y espacio", "Planeten und Weltraum", "Planetas e espaço", "Планеты и космос", "Pianeti e spazio"],
  ["t18", "Megastructures", "거대 인공 구조물", "巨型人造结构", "Mégastructures", "Megaestructuras", "Megastrukturen", "Megaestruturas", "Мегасооружения", "Megastrutture"],
  ["t19", "Cyber and Digital", "사이버와 디지털", "赛博与数字世界", "Cyber et numérique", "Ciberespacio y mundos digitales", "Cyber- und Digitalwelten", "Ciberespaço e mundos digitais", "Киберпространство и цифровые миры", "Cibernetica e mondi digitali"],
  ["t20", "Liminal Spaces and Dreams", "경계 공간과 꿈", "阈限空间与梦境", "Espaces liminaux et rêves", "Espacios liminales y sueños", "Liminale Räume und Träume", "Espaços liminares e sonhos", "Лиминальные пространства и сны", "Spazi liminali e sogni"],
  ["t21", "Art and Media", "미술과 매체", "艺术与媒介", "Art et médiums", "Arte y medios", "Kunst und Medien", "Arte e mídias", "Искусство и материалы", "Arte e mezzi espressivi"],
  ["t22", "Microcosms and Inner Worlds", "미시 세계와 내부 세계", "微观与内部世界", "Microcosmes et mondes intérieurs", "Microcosmos y mundos internos", "Mikrokosmen und Innenwelten", "Microcosmos e mundos internos", "Микромиры и внутренние миры", "Microcosmi e mondi interni"],
  ["t23", "Mathematics and Abstraction", "수학과 추상", "数学与抽象", "Mathématiques et abstraction", "Matemáticas y abstracción", "Mathematik und Abstraktion", "Matemática e abstração", "Математика и абстракция", "Matematica e astrazione"],
  ["t24", "Renewal and Frontier Civilizations", "재생과 경계 문명", "复苏与边界文明", "Renaissance et civilisations des frontières", "Renovación y civilizaciones fronterizas", "Erneuerung und Grenzzivilisationen", "Renovação e civilizações de fronteira", "Возрождение и цивилизации пограничья", "Rinascita e civiltà di frontiera"]
];

const common = [
  ["fixed-maps", "Fixed Map 200 (All Maps)", "Fixed Map 200 (전체)", "Fixed Map 200（全部）", "Fixed Map 200 (tout)", "Fixed Map 200 (todos)", "Fixed Map 200 (alle Karten)", "Fixed Map 200 (todos)", "Fixed Map 200 (все карты)", "Fixed Map 200 (tutte le mappe)"],
  ["fixed-theme-label", ...languages.map(() => "{gate} {name}")]
];

export function ltaOfficialWorldCandidateEntries(locale) {
  const column = languages.indexOf(locale) + 1;
  if (!column) return [];
  return [
    ...categories.map(row => [`official-world.mme-category.${row[0]}`, row[column]]),
    ...[...fixedMapRows10To14, ...fixedMapRows15To19, ...fixedMapRows20To24, ...fixedMapRows25To29]
      .map(row => [`official-world.${row[0]}`, row[column]]),
    ...common.map(row => [`official-world.${row[0]}`, row[column]])
  ];
}
