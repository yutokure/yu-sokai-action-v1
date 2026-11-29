# Yu Standard Tiles

MOD 3.0 / Visual 3.0向けの共通タイル素材ライブラリです。`npm run standard-tiles:build`で決定的に生成されるmetadataを`loadStandardTiles()`で読み込み、安定runtime ID（例: `surface.grass`、`wall.stone`）から6 offsetまたはBLOB47 tileを参照します。

```js
import { loadStandardTiles, composeHsv } from "./index.mjs";
const tiles = await loadStandardTiles();
const grass = tiles.material("surface.grass");
const blockedGrass = tiles.alias("surface.grass.as-wall");
const tint = composeHsv({ hue: 15, saturation: .8 }, { value: .9 });
```

HSV指定は描画時パラメータであり、atlas、semantic ID、runtime IDを変更しません。既定値は無変換です。

正式配布版は`npm run standard-tiles:release`で決定的に再生成・監査できます。配布物は`dist/yu-standard-tiles/Yu-Standard-Tiles-1.1.0.yuactionmod`です。1.1.0は承認済みatlasとmetadataを1 byteも変更せず、`standard-atlas`、`standard-materials`、`standard`のWorldGen 3.0 resourceを追加します。registry、authoring manifest、atlas、metadata、レビュー成果物へhash固定された利用者承認がすべて一致する場合だけ生成できます。
