import { CHALLENGE_WORLDS, getChallengeDungeons } from "../challenge-dungeons.js";
import { defineMessages } from "./index.js";

const provisional = Object.freeze({ provisional: true });
const labels = {
  A: ["自然の世界", ["初心者の森", "暗闇の洞窟", "迷宮の遺跡", "地下神殿", "魔法の庭園", "水晶の洞窟", "古代の迷宮", "竜の巣窟", "星の平原", "終焉の塔"]],
  B: ["炎の世界", ["炎の森", "灼熱の洞窟", "黒曜石の遺跡", "火炎神殿", "紅蓮の庭園", "溶岩の回廊", "熔炉の迷宮", "火竜の巣窟", "灰の広間", "紅蓮の塔"]],
  C: ["氷の世界", ["氷結の森", "凍てつく洞窟", "氷封の遺跡", "氷晶神殿", "白銀の庭園", "霜の回廊", "永久凍土の迷宮", "氷竜の巣窟", "オーロラの広間", "氷獄の塔"]],
  D: ["闇の世界", ["月影の森", "影の洞窟", "夜霧の遺跡", "地下墓所", "宵闇の庭園", "薄明の回廊", "冥界の迷宮", "夜獣の巣窟", "蝋燭の広間", "真夜中の塔"]],
  E: ["雷の世界", ["雷鳴の野", "稲妻の洞窟", "導線の遺跡", "放電施設", "電光の庭園", "閃光の回廊", "変電の迷宮", "雷竜の巣窟", "蓄電の広間", "雷雲の塔"]],
  F: ["水の世界", ["川辺の森", "水鏡の洞窟", "干潟の遺跡", "水門神殿", "水輪の庭園", "蛇行水路", "潮騒の迷宮", "渦潮の巣窟", "青波の広間", "水脈の塔"]],
  G: ["大地の世界", ["黄土の野", "鉱脈の洞窟", "砂岩の遺跡", "採掘場", "岩の庭園", "地層の回廊", "石切場の迷宮", "鉱竜の巣窟", "琥珀の広間", "地層の塔"]],
  H: ["魔力の世界", ["幻草の野", "幻光の洞窟", "封印の遺跡", "魔導工房", "夢の庭園", "幻術の回廊", "幻影の迷宮", "夢獣の巣窟", "幻月の広間", "夢幻の塔"]],
  I: ["光の世界", ["朝光の森", "光芒の洞窟", "白亜の遺跡", "曙の聖堂", "日輪の庭園", "光柱の回廊", "聖域の迷宮", "光竜の巣窟", "天窓の広間", "暁の塔"]],
  J: ["星の世界", ["星屑の野", "隕石の洞窟", "軌道の遺跡", "宇宙観測所", "惑星の庭園", "彗星の回廊", "銀河の迷宮", "星竜の巣窟", "星雲の広間", "星界の塔"]],
  X: ["極限の世界", ["極限の地"]]
};

const floorDescriptions = [
  ["field", "障害物の点在する開けた地形です。"],
  ["cave", "曲がりくねった地下道が続きます。"],
  ["narrow-maze", "細い通路でつながる迷路です。"],
  ["rooms", "大小の部屋が通路でつながっています。"],
  ["circle", "円形の部屋で戦います。"],
  ["snake", "一本の曲がりくねった通路を進みます。"],
  ["wide-maze", "幅広い通路が伸びる迷路です。"],
  ["circle-rooms", "円形の部屋が通路でつながっています。"],
  ["single-room", "一つの四角い広間で戦います。"],
  ["mixed", "有効な生成タイプやワールドの中から抽選します。"]
];

defineMessages("challenge", [
  ["title", "チャレンジ"],
  ["world.selection-label", "{name}（{legacyId}世界）"],
  ["save.checkpoint", "チャレンジの途中経過"],
  ["save.records", "チャレンジの攻略記録"],
  ...CHALLENGE_WORLDS.flatMap(world => {
    const [worldLabel, dungeonLabels] = labels[world.id];
    return [
      [`world.${world.id.toLowerCase()}.name`, worldLabel, undefined, provisional],
      ...getChallengeDungeons(world.id).map((dungeon, index) => [
        dungeon.nameKey.slice("challenge.".length), dungeonLabels[index], undefined,
        world.id === "A" || world.id === "X" ? undefined : provisional
      ])
    ];
  }),
  ...floorDescriptions.map(([id, text]) => [`layout.${id}.description`, text, undefined, provisional])
]);
