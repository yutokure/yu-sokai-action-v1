import { imageMime, readImageDimensions } from "../mods3/asset-registry.js";
import { MOD3_LIMITS } from "../mods3/constants.js";
import { decodeCollisionBinary, decodeCollisionJson, decodeCollisionPng, decodeRegionPng } from "./collision-codec.js";

const LIMITS = MOD3_LIMITS.normal;

export function fixedImageFileInfo(bytes, name) {
  if (bytes.length > LIMITS.imageBytes) throw new Error("画像は16 MB以下にしてください");
  const mime = imageMime(name);
  const dimensions = readImageDimensions(bytes, name);
  if (!mime || !dimensions || [dimensions.width, dimensions.height].some(edge => edge < 1 || edge > LIMITS.imageDimension)) {
    throw new Error(`画像形式と寸法を確認してください（最大${LIMITS.imageDimension}px）`);
  }
  return { mime, ...dimensions };
}

export async function decodeFixedImage(bytes, name) {
  const { mime, width, height } = fixedImageFileInfo(bytes, name);
  const image = new Image();
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  try {
    if (typeof image.decode === "function") {
      image.src = url;
      await image.decode();
    } else {
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });
    }
    // JPEG orientation can swap the encoded axes after browser decoding.
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight !== width * height) {
      throw new Error("画像の読み込み寸法が一致しません");
    }
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function fixedPixelSizes(image, maximum = LIMITS.fixedMapDimension) {
  const sizes = [];
  for (let value = 1; value <= 128; value++) {
    if (image.width % value || image.height % value) continue;
    if ([image.width / value, image.height / value].every(edge => edge >= 3 && edge <= maximum)) sizes.push(value);
  }
  return sizes;
}

function fixedGridPngSize(bytes, maximum) {
  const dimensions = readImageDimensions(bytes, "grid.png");
  if (!dimensions || [dimensions.width, dimensions.height].some(edge => edge < 3 || edge > maximum)) {
    throw new Error(`3〜${maximum}マスのPNGを選んでください`);
  }
  return dimensions;
}

export async function decodeFixedCollision(file, bytes, maximum = LIMITS.fixedMapDimension) {
  if (/\.png$/iu.test(file.name)) {
    fixedGridPngSize(bytes, maximum);
    return decodeCollisionPng(bytes, { maximum });
  }
  if (/\.bin$/iu.test(file.name)) {
    const decoded = decodeCollisionBinary(bytes, maximum);
    if (bytes.length !== 10 + Math.ceil(decoded.width * decoded.height / 8)) throw new Error("通行判定ファイルの長さが一致しません");
    return decoded;
  }
  return decodeCollisionJson(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), maximum);
}

export function decodeFixedRegion(bytes, maximum = LIMITS.fixedMapDimension) {
  fixedGridPngSize(bytes, maximum);
  return decodeRegionPng(bytes, { maximum });
}
