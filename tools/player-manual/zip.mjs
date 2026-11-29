import { deflateRawSync } from "node:zlib";
import { crc32 } from "../../src/mods3/zip-reader.js";

// Classic ZIP with deterministic order, timestamps and permissions. The manual
// is small enough to assemble in memory, then write the finished archive once.
export function manualZip(files) {
  const local = [];
  const directory = [];
  let offset = 0;
  if (files.size > 0xffff) throw new RangeError("Too many manual ZIP entries");
  for (const path of [...files.keys()].sort()) {
    const name = Buffer.from(path, "ascii");
    if (!/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/u.test(path) || path.split("/").some(part => part === ".." || part === ".")) {
      throw new Error("Invalid manual ZIP path " + path);
    }
    const data = Buffer.from(files.get(path));
    const compressed = path.endsWith(".png") ? data : deflateRawSync(data, { level: 6 });
    const method = compressed === data ? 0 : 8;
    const crc = crc32(data);

    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(method, 8);
    header.writeUInt16LE(33, 12); // DOS date: 1980-01-01
    header.writeUInt32LE(crc, 14);
    header.writeUInt32LE(compressed.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(name.length, 26);
    local.push(header, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    header.copy(central, 6, 4, 30);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += header.length + name.length + compressed.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(directory.reduce((sum, part) => sum + part.length, 0), 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, ...directory, end]);
}
