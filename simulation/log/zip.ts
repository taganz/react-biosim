/**
 * A minimal zip writer for the log: each entry compressed with the browser's (or Node's) own deflate,
 * through CompressionStream, so it needs no library and does not block while it compresses.
 * The files are read by public/log-zip.js. No zip64: an entry or the whole zip must stay under 4 GB.
 */

export interface ZipEntry {
  name: string;
  /** the content, as for a Blob: strings are written as UTF-8 */
  parts: BlobPart[];
}

const LIMIT = 0xffffffff;

let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;
  crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[n] = c >>> 0;
  }
  return crcTable;
}

/** CRC-32 of the bytes, going on from a previous value (0 to start) */
export function crc32(bytes: Uint8Array, previous = 0): number {
  const table = getCrcTable();
  let crc = ~previous;
  for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return ~crc >>> 0;
}

/** date and time in the MS-DOS format of zip headers */
function dosDateTime(date: Date): { time: number; date: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

interface Compressed {
  name: Uint8Array;
  crc: number;
  size: number;
  data: Blob;
}

async function compress(name: string, source: Blob): Promise<Compressed> {
  let crc = 0;
  let size = 0;
  const measured = source.stream().pipeThrough(
    new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform(chunk, controller) {
        crc = crc32(chunk, crc);
        size += chunk.length;
        controller.enqueue(chunk);
      },
    }),
  );
  const data = await new Response(measured.pipeThrough(new CompressionStream("deflate-raw"))).blob();
  if (size > LIMIT || data.size > LIMIT) throw new Error(`${name} is too large for a zip file (4 GB)`);
  return { name: new TextEncoder().encode(name), crc, size, data };
}

/**
 * Makes a zip with the entries, deflated. The content is copied when this is called, so the caller can
 * change its arrays at once.
 */
export async function createZip(entries: ZipEntry[], date = new Date()): Promise<Blob> {
  // copy the content now, before the first await
  const sources = entries.map((entry) => ({ name: entry.name, blob: new Blob(entry.parts) }));
  const compressed: Compressed[] = [];
  for (const source of sources) compressed.push(await compress(source.name, source.blob));

  const dos = dosDateTime(date);
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const entry of compressed) {
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true); // version needed: 2.0, deflate
    local.setUint16(6, 0x0800, true); // the name is UTF-8
    local.setUint16(8, 8, true); // deflate
    local.setUint16(10, dos.time, true);
    local.setUint16(12, dos.date, true);
    local.setUint32(14, entry.crc, true);
    local.setUint32(18, entry.data.size, true);
    local.setUint32(22, entry.size, true);
    local.setUint16(26, entry.name.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, entry.name as BlobPart, entry.data);

    const record = new DataView(new ArrayBuffer(46 + entry.name.length));
    record.setUint32(0, 0x02014b50, true);
    record.setUint16(4, 20, true); // made by
    record.setUint16(6, 20, true); // needed
    record.setUint16(8, 0x0800, true);
    record.setUint16(10, 8, true);
    record.setUint16(12, dos.time, true);
    record.setUint16(14, dos.date, true);
    record.setUint32(16, entry.crc, true);
    record.setUint32(20, entry.data.size, true);
    record.setUint32(24, entry.size, true);
    record.setUint16(28, entry.name.length, true);
    // extra field, comment, disk, internal and external attributes: 0
    record.setUint32(42, offset, true);
    const bytes = new Uint8Array(record.buffer);
    bytes.set(entry.name, 46);
    central.push(bytes);

    offset += 30 + entry.name.length + entry.data.size;
    if (offset > LIMIT) throw new Error("The log is too large for a zip file (4 GB)");
  }

  const centralSize = central.reduce((sum, bytes) => sum + bytes.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, compressed.length, true);
  end.setUint16(10, compressed.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...(central as BlobPart[]), end.buffer], { type: "application/zip" });
}
