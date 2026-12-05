# Yuソーカイアクション

剣と銃を使い分けて迷宮を進む、見下ろし視点の2Dアクションゲームです。敵を倒して主人公を育てたり、生成された世界を巡ったり、地形や敵を配置して自分の世界を作ったりできます。

## 遊び始める

1. GitHub Release の「Assets」から Windows 版または Android 版を入手します。 [v1.1.0 の配布ページ](https://github.com/yutokure/yu-sokai-action-v1/releases/tag/v1.1.0)
2. ダウンロードしたファイルを開きます。Windows のセットアップ版と Android 版は、画面の案内に沿ってインストールします。 [入手とインストール](docs/player/INSTALL.md)
3. ゲームのタイトルで「遊び方」→「実践チュートリアル」→「基本操作の練習」を選ぶと、移動や攻撃を試せます。すぐに戦ってみたいときは、「プレイ」からチャレンジの「初心者の森」へ進めます。 [クイックスタート](docs/player/QUICKSTART.md)

設定から日本語、英語、韓国語、中国語（簡体字）、フランス語、スペイン語、ドイツ語、ポルトガル語（ブラジル）、ロシア語、イタリア語を選べます。日本語以外の9言語は翻訳開発中です。日本語のままの箇所や調整中の表現が残る場合があります。 [設定と言語](docs/player/CONFIGURATION.md)

## 遊び方を選ぶ

| モード | できること |
| --- | --- |
| チャレンジ | 決められた難度の迷宮に挑みます。 |
| フリープレイ | 世界、迷宮、生成タイプを決めて出撃します。探索モードでは敵のいない地形を歩けます。 |
| ムゲンジゲン | 階層を進むたびに、抽選でさまざまな世界を訪ねます。 |
| MME | ワールドを指定するか、テーマや地理を選んで抽選します。 |
| BlockDim | 次元とブロックを組み合わせて迷宮に出撃します。 |
| マイワールド | 地形や敵を置き、その場で試遊します。作った世界は作品として保存できます。 |

## 説明書とサポート

- ゲーム内では、タイトルの「遊び方」から「プレイヤーズガイド」を開けます。ブラウザーで読む場合は [プレイヤーマニュアル](docs/PLAYER_MANUAL.md) を、オフラインで読む場合は v1.1.0 の配布ページにある電子説明書 ZIP を使います。 [電子説明書の開き方](docs/player/INSTALL.md#電子説明書をオフラインで読む)
- ボタンやキーを調べる [操作一覧](docs/player/CONTROLS.md)
- 別の端末やアプリで続きを遊ぶ [保存データを移す](docs/player/SAVE_DATA.md)
- 起動や再開で困ったとき [FAQ](docs/player/FAQ.md) · [v1.1.0 の既知の問題と制約](docs/player/KNOWN_ISSUES.md)
- 不具合を報告する [報告に添える情報](docs/player/FAQ.md#不具合を報告したい) · [GitHub Issues](https://github.com/yutokure/yu-sokai-action-v1/issues)

## 制作と開発

- 地形、作品、MODパックを作る [制作者向け案内](docs/CREATOR_GUIDE.md)
- ソースをブラウザーで起動し、ビルドや検証を行う [開発者向け案内](docs/DEVELOPMENT.md)
- プレイヤー・制作者・開発者向けの案内 [資料索引](docs/README.md)

### デスクトップ／Android アプリ（Tauri 2）

ネイティブ版をソースから作る場合は、ビルド機の前提と実行順を確認してください。 [Tauri 2のビルド手順](docs/DEVELOPMENT.md#デスクトップandroid-アプリtauri-2)

[v1.1.0 リリースノート](RELEASE_NOTES.md) · [変更履歴](CHANGELOG.md)

## ライセンス

本プロジェクトのコードと文書は MIT License、権利を持つゲーム素材は CC0 1.0 Universal で公開します。第三者のライセンスと出典は通知をご覧ください。 [MIT License](LICENSE) · [ゲーム素材のCC0公開](docs/ASSET_LICENSE.md) · [第三者通知](docs/THIRD_PARTY_NOTICES.md)
