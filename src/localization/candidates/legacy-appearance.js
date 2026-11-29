const languages = ["en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];

const rows = [
  ["theme.castle", "Blue Moon Capital", "푸른 달의 왕도", "蓝月王都", "Capitale de la Lune bleue", "Capital de la Luna Azul", "Königsstadt des Blauen Mondes", "Capital da Lua Azul", "Столица Синей Луны", "Capitale della Luna Blu"],
  ["theme.verdant", "Verdant Cavern", "초록빛 동굴", "翠绿洞窟", "Grotte verdoyante", "Caverna verde", "Grüne Höhle", "Caverna verdejante", "Зелёная пещера", "Caverna verdeggiante"],
  ["theme.desert", "Sea of Golden Sand", "황금 모래 바다", "黄金沙海", "Mer de sable doré", "Mar de arena dorada", "Goldenes Sandmeer", "Mar de areia dourada", "Море золотого песка", "Mare di sabbia dorata"],
  ["theme.coast", "Ultramarine Coast", "군청빛 해안", "群青海岸", "Côte outremer", "Costa ultramarina", "Ultramarinküste", "Costa ultramarina", "Ультрамариновый берег", "Costa oltremare"],
  ["theme.neon", "Neon Night City", "네온의 밤 도시", "霓虹夜都", "Ville nocturne aux néons", "Ciudad nocturna de neón", "Nächtliche Neonstadt", "Cidade noturna de néon", "Ночной город неона", "Città notturna al neon"],
  ["theme.factory", "Clockwork Foundry", "태엽 주조소", "机械工厂", "Fonderie mécanique", "Fundición mecánica", "Mechanische Gießerei", "Fundição mecânica", "Механическая литейная", "Fonderia meccanica"],
  ["theme.abstract", "Abstract Realm", "추상 영역", "抽象领域", "Domaine abstrait", "Dominio abstracto", "Abstraktes Reich", "Domínio abstrato", "Абстрактная область", "Dominio astratto"],
  ["theme.void", "Void Realm X", "허무계 X", "虚无界 X", "Royaume du vide X", "Reino del vacío X", "Reich der Leere X", "Reino do vazio X", "Мир пустоты X", "Regno del vuoto X"],
  ["preview", "{theme} / {style}", "{theme} / {style}", "{theme}／{style}", "{theme} / {style}", "{theme} / {style}", "{theme} / {style}", "{theme} / {style}", "{theme} / {style}", "{theme} / {style}"],
  ["style.geometry", "Geometric patterns", "기하학 무늬", "几何图案", "Motifs géométriques", "Motivos geométricos", "Geometrische Muster", "Padrões geométricos", "Геометрические узоры", "Motivi geometrici"],
  ["style.medieval-stone", "Medieval stonework", "중세 석조", "中世纪石造", "Maçonnerie médiévale", "Cantería medieval", "Mittelalterliches Mauerwerk", "Cantaria medieval", "Средневековая кладка", "Muratura medievale"],
  ["style.east-asian", "East Asian style", "동아시아풍", "东亚风格", "Style d’Asie de l’Est", "Estilo de Asia oriental", "Ostasiatischer Stil", "Estilo do leste asiático", "Восточноазиатский стиль", "Stile dell’Asia orientale"],
  ["style.forest", "Forest", "숲", "森林", "Forêt", "Bosque", "Wald", "Floresta", "Лес", "Foresta"],
  ["style.wetland-fungal", "Wetlands and fungi", "습지와 버섯", "湿地与菌类", "Marais et champignons", "Humedales y hongos", "Feuchtgebiet und Pilze", "Pântanos e fungos", "Болота и грибы", "Paludi e funghi"],
  ["style.arid-frontier", "Dry frontier", "건조한 개척지", "干旱边陲", "Confins arides", "Frontera árida", "Trockenes Grenzland", "Fronteira árida", "Засушливое пограничье", "Frontiera arida"],
  ["style.volcanic", "Volcanoes and lava", "화산과 용암", "火山与熔岩", "Volcans et lave", "Volcanes y lava", "Vulkane und Lava", "Vulcões e lava", "Вулканы и лава", "Vulcani e lava"],
  ["style.waterways", "Waterways", "수로", "水道", "Voies d’eau", "Canales", "Wasserwege", "Canais", "Водные пути", "Vie d’acqua"],
  ["style.reef", "Coral reef", "산호초", "珊瑚礁", "Récif corallien", "Arrecife de coral", "Korallenriff", "Recife de coral", "Коралловый риф", "Barriera corallina"],
  ["style.ice-snow", "Snow and ice", "눈과 얼음", "冰雪", "Neige et glace", "Nieve y hielo", "Schnee und Eis", "Neve e gelo", "Снег и лёд", "Neve e ghiaccio"],
  ["style.city-cyber", "Cyber city", "사이버 도시", "赛博城市", "Ville cybernétique", "Ciberciudad", "Cyberstadt", "Cibercidade", "Кибергород", "Città cibernetica"],
  ["style.space-hologram", "Space and holograms", "우주와 홀로그램", "宇宙与全息影像", "Espace et hologrammes", "Espacio y hologramas", "Weltraum und Hologramme", "Espaço e hologramas", "Космос и голограммы", "Spazio e ologrammi"],
  ["style.industrial", "Industrial complex", "산업 시설", "工业设施", "Complexe industriel", "Complejo industrial", "Industrieanlage", "Complexo industrial", "Промышленный комплекс", "Complesso industriale"],
  ["style.lab-facility", "Research facility", "연구 시설", "研究设施", "Centre de recherche", "Centro de investigación", "Forschungsanlage", "Centro de pesquisa", "Исследовательский комплекс", "Centro di ricerca"],
  ["style.dream-festival", "Dream festival", "꿈의 축제", "梦境节庆", "Fête onirique", "Festival de ensueño", "Traumfest", "Festival dos sonhos", "Праздник грёз", "Festa dei sogni"],
  ["style.crystal-geometric", "Crystals and geometry", "결정과 기하학 무늬", "晶体与几何", "Cristaux et géométrie", "Cristales y geometría", "Kristalle und Geometrie", "Cristais e geometria", "Кристаллы и геометрия", "Cristalli e geometria"],
  ["style.horror", "Horror", "공포", "恐怖", "Horreur", "Terror", "Horror", "Terror", "Ужасы", "Orrore"],
  ["style.cosmic-abyss", "Cosmic abyss", "우주의 심연", "宇宙深渊", "Abîme cosmique", "Abismo cósmico", "Kosmischer Abgrund", "Abismo cósmico", "Космическая бездна", "Abisso cosmico"],
  ["style.corruption-organic", "Organic decay", "유기물 부패", "有机物侵蚀", "Décomposition organique", "Deterioro orgánico", "Organischer Verfall", "Deterioração orgânica", "Органическое разложение", "Decomposizione organica"]
];

export function ltaLegacyAppearanceCandidateEntries(locale) {
  const column = languages.indexOf(locale) + 1;
  return column ? rows.map(row => [`legacy-appearance.${row[0]}`, row[column]]) : [];
}
