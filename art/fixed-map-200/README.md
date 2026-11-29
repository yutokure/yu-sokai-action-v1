# Fixed Map 200 Authoring Sources

このdirectoryはFixed Map 200の**authoring-side source root**です。

Runtimeが直接読むMOD packageではありません。

想定構造:

~~~text
art/fixed-map-200/
  fm10-jrpg-towns/
    fm10-01/
    ...
    fm10-10/
  fm11-jrpg-castle-authority/
    ...
~~~

各Theme PackのProduction Gateは自分のdirectoryだけを所有します。

ここでは既存Tile / Decoration / visual assetを意図的に配置するsourceを保持し、build-timeに現行MOD 3.0 fixedMap contractへcompileします。

Runtime outputは`generated/fixed-map-200/fixed-map-200-fmNN/`へ置きます。

authoring sourceの詳細schemaとDecoration taggingはFM-02、3種の実制作による検証はFM-04で確定します。

詳細: `docs/FIXED_MAP_200_AUTHORING_LAYOUT.md`
