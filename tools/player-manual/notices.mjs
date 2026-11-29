import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { html } from "./html.mjs";

const sources = [
  ["LICENSE", "license/MIT.txt", "MIT License"],
  ["docs/ASSET_LICENSE.md", "license/assets.txt", "図版と素材の利用条件（CC0 1.0）"],
  ["docs/THIRD_PARTY_NOTICES.md", "license/third-party.txt", "第三者通知"],
  ["THIRD_PARTY_LICENSE_YU_ROGUELIKE.txt", "license/yu-roguelike.txt", "Yu Roguelike Project · MIT License"]
];

export async function addManualNotices(files, root, { version, edition }) {
  const notices = [];
  for (const [source, path, title] of sources) {
    const data = await readFile(new URL(source, root));
    if (!data.toString("utf8").trim()) throw new Error("Empty manual notice " + source);
    files.set(path, data);
    notices.push({ title, path, source, sha256: createHash("sha256").update(data).digest("hex") });
  }
  const links = notices.map(({ path, title, source }) =>
    `<li><a href="${html(path)}">${html(title)}</a> <small><code>${html(source)}</code></small></li>`).join("");
  files.set("notices.html", `<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${edition === "preview" ? '<meta name="robots" content="noindex,nofollow">' : ""}<title>ライセンスと出典 · v${version}</title><link rel="stylesheet" href="style.css"></head>
<body><header class="masthead"><div class="masthead-inner"><a class="brand" href="index.html">Yuソーカイアクション</a>
<span class="edition">v${version}${edition === "preview" ? " プレビュー" : ""}</span></div></header>
<main class="notice-page"><h1>ライセンスと出典</h1><article>
<p>この電子説明書はゲーム内のプレイヤーズガイド、学習記事、配布用の案内をもとに編集しています。</p>
<ul>${links}</ul>
<p>図版ごとの原本、撮影・作図時のビルドまたはソース、SHA-256は<a href="coverage.json">収録記録</a>に記載しています。</p>
</article></main></body></html>\n`);
  return notices;
}
