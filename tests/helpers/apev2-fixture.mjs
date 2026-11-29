import { Buffer } from "node:buffer";

export function apeV2Tag({ header = false, footer = true, value = "Loudness fixture" } = {}) {
  const body = Buffer.from(value, "utf8");
  const key = Buffer.from("Title\0", "ascii");
  const item = Buffer.alloc(8 + key.length + body.length);
  item.writeUInt32LE(body.length);
  key.copy(item, 8);
  body.copy(item, 8 + key.length);
  const flags = ((header ? 0x80000000 : 0) | (footer ? 0 : 0x40000000)) >>> 0;
  const block = type => {
    const bytes = Buffer.alloc(32);
    bytes.write("APETAGEX", 0, "ascii");
    bytes.writeUInt32LE(2000, 8);
    bytes.writeUInt32LE(item.length + bytes.length, 12);
    bytes.writeUInt32LE(1, 16);
    bytes.writeUInt32LE((flags | (type === "header" ? 0x20000000 : 0)) >>> 0, 20);
    return bytes;
  };
  return Buffer.concat([
    ...(header ? [block("header")] : []),
    item,
    ...(footer ? [block("footer")] : [])
  ]);
}
