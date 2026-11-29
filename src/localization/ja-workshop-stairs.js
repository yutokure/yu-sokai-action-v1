import { defineMessages } from "./index.js";

defineMessages("workshop-stairs", [
  ["label", "階段"],
  ["spawn", "開始地点"],
  ["place", "階段を置く"],
  ["remove", "階段を取り除く"],
  ["blocked", "開始地点または階段があります"],
  ["replace-image", "画像の地形に入れ替えますか？ {size}。敵・物体などの配置と開始地点・階段は今の位置に保ちます。{reset}{foreground} 履歴から元に戻せます。"],
  ["region-generation", "{width}×{height}マスの範囲を生成します。開始地点、階段、物体、保護された通路は避けて選んでください。",
    { width: "integer", height: "integer" }]
]);
