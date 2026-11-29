# ワールドやMODを作る

ゲーム画面で配置や試遊を始めるには「マイワールド」を開きます。パックの仕様を調べたいときは「MODパックを作る」へ進んでください。

## マイワールドで作って遊ぶ

1. タイトルの「その他」から「マイワールド」を開きます。初めてなら「遊び方」→「実践チュートリアル」→「クリエイトの練習」で操作を試せます。
2. 神モードで地形や敵を配置し、ポペットを使って編集します。試遊で動きを確かめ、ポーズの「作品を保存」で編集内容を残します。 [編集と試遊](PLAYER_MANUAL.md#guide-workshop)
3. 別の環境へ作品を移すときは「作品を書き出す」で `.yuworld.json` を保存します。本編の出撃先として使うときは「本編用のMODを書き出す」で `.yuactionmod` を作り、タイトルの「MOD管理」で取り込みます。 [作品を残す](PLAYER_MANUAL.md#guide-workshop-projects)

## MODパックを作る

1. タイトルの「MOD管理」で「MODを作成」を選びます。
2. テンプレート、名前、IDを決め、「検査して書き出す」で `.yuactionmod` を作ります。
3. 「検査・取込」からパックを導入し、有効にします。必要な別のパックがある場合は、先にそのパックを導入して有効にします。 [MODを管理する](PLAYER_MANUAL.md#guide-mods)

手元でパックを組むときは、宣言型パックの形式、依存関係、参照できる資源を仕様で確かめます。 [MOD 3.0仕様](MOD_3_0_SPEC.md) · [JSON Schema](../schemas/mod3/) · [サンプルパック](../examples/yu-sokai-starter.yuactionmod)

## 素材・固定マップ・MME

- 素材の制作と記録 [アセット制作ルール](ASSET_PRODUCTION_RULES.md)
- 通行範囲を確認して固定画像の作品を作る [固定画像の作品](PLAYER_MANUAL.md#guide-workshop-projects) · [固定マップの制作形式](FIXED_MAP_200_AUTHORING_LAYOUT.md)
- MMEで既存の生成方式や構成を調べる [制作仕様](MEGA_MEGA_EXPANSION_AUTHORING_CONTRACT_V1.md)
- 現行配布のパックと原本の対応を調べる [管理済み配布のしくみ](mme/distribution/MANAGED-RUNTIME-LIFECYCLE-v2.md) · [配布マニフェスト](../tools/mme-g16/distribution.v1.json)

本プロジェクトのゲーム素材を使うときは、CC0の対象と素材ごとの出典を確かめてください。 [ゲーム素材のCC0公開](ASSET_LICENSE.md) · [ライセンスと第三者通知](THIRD_PARTY_NOTICES.md)
