import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { html } from "./html.mjs";

export const setupCapture = Object.freeze({
  sourceCommit: "8cac07099a28b8ea276084969150a63eff31f688",
  buildId: "51a81535be53a491a5f805156dac3aef3efd8d78df8f319a0aa1d0211bce7f81",
  generation: "db60056952c329e014138d2f22349ec5644a3179941ab08a5e55e0a742ce5e7c"
});
export const setupImage = "images/frp-l0-language-picker.png";
export const setupReceipt = "images/frp-l0-language-picker.json";

export async function loadSetupFigure() {
  const [bytes, receipt] = await Promise.all([setupImage, setupReceipt].map(path => readFile(new URL(path, import.meta.url))));
  const capture = JSON.parse(receipt);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (Object.entries(setupCapture).some(([key, value]) => capture[key] !== value) || capture.article !== "quickstart" || capture.locale !== "ja"
      || capture.sha256 !== sha256 || bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a"
      || bytes.readUInt32BE(16) !== capture.width || bytes.readUInt32BE(20) !== capture.height) {
    throw new Error("Language-picker figure does not match its sealed FRP-L0 capture receipt");
  }
  const { width, height } = capture;
  const caption = "初回起動時の「言語」画面";
  const alt = "日本語と、翻訳開発中の9言語から、ゲームで使う言語を選べます。";
  const path = "../" + setupImage;
  const body = `<figure><a class="zoom" href="${path}" aria-label="画像を拡大 · ${html(caption)}">
    <img src="${path}" alt="${html(alt)}" width="${width}" height="${height}" loading="lazy"></a>
    <figcaption>${html(caption)}</figcaption></figure>`;
  return { bytes, body, text: `${alt} ${caption}`,
    source: { path: setupImage, source: "tools/player-manual/" + setupImage, provenance: "tools/player-manual/" + setupReceipt,
      width, height, sha256, status: "sealed-freeze", capture } };
}
