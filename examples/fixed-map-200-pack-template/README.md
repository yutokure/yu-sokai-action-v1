# Fixed Map 200 Package Template

FM-01で固定した**旧MOD 3.0形式のnon-shipping skeleton**です。2026-09-24のfixed-tile設計改訂後も歴史的なresource 0件fixtureとして保持します。fixed-tileのロード実例ではありません。

このdirectoryは製品へbundleしません。MOD 3.0 packageの最小レイアウトと、20 Theme Packが互いに独立したmanifestを持てることを示すためのfixtureです。

現在は`maps/fixed-maps.json`が空arrayなのでfixedMap resourceは0件です。

将来のfixed-tile Production Packでは、1 map = 1 JSONを目標とします。以下は設計案でありFM-04/05の実装完了まではロードできません。

~~~text
manifest.json
maps/
  fm10-01.json
  fm10-02.json
  ...
~~~

manifestの`content.fixedMaps`へper-map JSONを列挙し、`exports.fixedMap`へlocal IDsを列挙します。旧fixed-image資産の必須条件をfixed-tileへ継承しません。

詳細は`docs/FIXED_MAP_200_AUTHORING_LAYOUT.md`を参照してください。
