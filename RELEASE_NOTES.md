# Yuソーカイアクション v1.0.0

剣と銃を使い分けて迷宮を進む、見下ろし視点の2Dアクションゲームです。「遊び方」から「実践チュートリアル」を開くと、移動や攻撃を試せます。

## 主な遊び方

- **チャレンジ**では、決められた難度の迷宮に挑みます。初めてなら「自然の世界（A世界）」の「初心者の森」から始められます。
- **フリープレイ**では、迷宮や生成方式を選べます。探索モードでは敵がいない地形を歩けます。
- **ムゲンジゲン**では階層を進むたびにさまざまな世界を訪ね、**MME**では気になるワールドを指定したり抽選したりできます。**BlockDim**では次元とブロックを組み合わせて出撃します。
- **マイワールド**では地形や敵を配置して試遊し、作品を保存できます。MOD管理で地形や演出のパックを追加でき、音楽プレーヤーでは手元の曲を再生してイコライザーで調整できます。

## ダウンロードと動作環境

- **Windows（x64）**では、セットアップ版をインストールするか、実行ファイル版の `.exe` を開きます。ゲームの表示には WebView2 Runtime を使います。
- **Android** では、端末に `.apk` をダウンロードしてインストールします。アプリの設定上の最低要件は Android 8.0（API 26）です。操作には画面のスティックとボタンを使います。
- **電子説明書**は ZIP をすべて展開し、`index.html` をブラウザーで開きます。ネット接続なしで読めます。
- **SHA256SUMS.txt** でダウンロードしたファイルを照合できます。

[v1.0.0 の配布ページ](https://github.com/yutokure/yu-sokai-action-v1/releases/tag/v1.0.0) · [インストールと照合の手順](https://github.com/yutokure/yu-sokai-action-v1/blob/v1.0.0/docs/player/INSTALL.md) · [保存データを移す](https://github.com/yutokure/yu-sokai-action-v1/blob/v1.0.0/docs/player/SAVE_DATA.md)

以前の署名の Android 版には、正式版の APK を上書きできません。アンインストールすると端末内の保存が削除されます。旧版で保存を JSON に書き出してからアンインストールし、正式 APK を入れ直して JSON を読み込んでください。

## 言語

日本語、英語、韓国語、中国語（簡体字）、フランス語、スペイン語、ドイツ語、ポルトガル語（ブラジル）、ロシア語、イタリア語を選べます。日本語以外の9言語は翻訳開発中です。一部に日本語や調整中の表現が残る場合があります。「設定」の言語一覧から「日本語」に戻せます。 [設定と言語](https://github.com/yutokure/yu-sokai-action-v1/blob/v1.0.0/docs/player/CONFIGURATION.md)

## 既知の問題とサポート

音楽の読み込みが終わる前に次のフロアへ進むことがあります。一部のワールドでは生成中に描画が一時的に止まることがあります。起動や再開で困ったときは FAQ をご覧ください。 [既知の問題と制約](https://github.com/yutokure/yu-sokai-action-v1/blob/v1.0.0/docs/player/KNOWN_ISSUES.md) · [FAQ](https://github.com/yutokure/yu-sokai-action-v1/blob/v1.0.0/docs/player/FAQ.md) · [GitHub Issues](https://github.com/yutokure/yu-sokai-action-v1/issues)

## ライセンス

本プロジェクトのコードと文書は MIT License、権利を持つゲーム素材は CC0 1.0 Universal で公開します。 [ライセンスと第三者通知](https://github.com/yutokure/yu-sokai-action-v1/blob/v1.0.0/docs/THIRD_PARTY_NOTICES.md)
