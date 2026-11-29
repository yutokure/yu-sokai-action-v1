# MOD 3.0 JSON Schema

- `manifest.schema.json`：`manifest.json`の入口。
- `resources.schema.json`：29種類（既存21種類 + WorldGen 4.5 Gate Bの8種類）の公開リソース定義。
- `semantic-vocabulary.json`：role、trait、usage、reuse scope、share group、Palette slotの正式語彙。
- `generation-graph.schema.json`：安全生成DAG。

JSON Schema draft 2020-12を使用します。相対`$ref`はこのディレクトリを基準に解決します。ランタイムは同じ制約を`src/mods3/validation.js`で適用し、テストでSchemaの型一覧とランタイム定数の一致を検証します。

WorldGen 4.5 Gate Bでは`algorithmKernel`、`algorithmPipeline`、`macroLandmass`、`environmentalField`、`macroFeatureNetwork`、`biomeArchitecture`、`ecotoneProfile`、`worldGeography`を追加しています。`algorithmModel`は任意のdata contractとして後続Gateで必要性を判断し、Gate Bでは実装しません。

WorldGen 4.5の最終runtime targetは`4.5.0`、MOD APIは`3.0`です。Gate P/Qのrelease closureではこのSchema／runtime contractを変更せず、完了証跡を`reports/worldgen45/gate-q-closure.json`へ記録しています。
