// Reads the entries of a zip file (the .zip the log saves, or one made by any zip tool) in the browser,
// without a library: each entry is a slice of the file, inflated with DecompressionStream as it is read,
// so a large entry is never read whole. Used by log-report.html and species-tree.html.
// No zip64 and no encryption. The writer is simulation/log/zip.ts.
(function (root) {
  "use strict";

  /** the bytes of a part of a Blob */
  const bytesOf = async (blob, start, end) => new Uint8Array(await blob.slice(start, end).arrayBuffer());

  /**
   * The files in the zip: [{ name, size, open }], where open() returns a promise of a ReadableStream of
   * its content. Folders and macOS metadata (__MACOSX/) are left out.
   */
  async function readZip(blob) {
    // the end of central directory record is in the last 22 bytes, plus a comment of up to 64 KB
    const tailStart = Math.max(0, blob.size - 22 - 0xffff);
    const tail = await bytesOf(blob, tailStart, blob.size);
    const tailView = new DataView(tail.buffer);
    let end = -1;
    for (let i = tail.length - 22; i >= 0; i--) {
      if (tailView.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error("it is not a zip file");
    const count = tailView.getUint16(end + 10, true);
    const centralSize = tailView.getUint32(end + 12, true);
    const centralOffset = tailView.getUint32(end + 16, true);
    if (count === 0xffff || centralOffset === 0xffffffff) throw new Error("zip64 files are not supported");

    const central = await bytesOf(blob, centralOffset, centralOffset + centralSize);
    const view = new DataView(central.buffer);
    const decoder = new TextDecoder();
    const entries = [];
    let p = 0;
    for (let i = 0; i < count; i++) {
      if (view.getUint32(p, true) !== 0x02014b50) throw new Error("the zip file is damaged");
      const flags = view.getUint16(p + 8, true);
      const method = view.getUint16(p + 10, true);
      const compressedSize = view.getUint32(p + 20, true);
      const size = view.getUint32(p + 24, true);
      const nameLength = view.getUint16(p + 28, true);
      const extraLength = view.getUint16(p + 30, true);
      const commentLength = view.getUint16(p + 32, true);
      const offset = view.getUint32(p + 42, true);
      const name = decoder.decode(central.subarray(p + 46, p + 46 + nameLength));
      p += 46 + nameLength + extraLength + commentLength;
      if (name.endsWith("/") || name.startsWith("__MACOSX/")) continue;
      entries.push({
        name,
        size,
        open: async () => {
          if (flags & 1) throw new Error(`${name} is encrypted`);
          if (compressedSize === 0xffffffff || size === 0xffffffff || offset === 0xffffffff) {
            throw new Error(`${name} is too large (zip64 is not supported)`);
          }
          if (method !== 0 && method !== 8) throw new Error(`${name} uses a compression that is not supported`);
          // the local header repeats the name and can have another extra field: its lengths give where the data starts
          const local = new DataView((await bytesOf(blob, offset, offset + 30)).buffer);
          if (local.getUint32(0, true) !== 0x04034b50) throw new Error("the zip file is damaged");
          const start = offset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
          const data = blob.slice(start, start + compressedSize).stream();
          return method === 8 ? data.pipeThrough(new DecompressionStream("deflate-raw")) : data;
        },
      });
    }
    return entries;
  }

  const isZipName = (name) => /\.zip$/i.test(name);

  root.LogZip = { readZip, isZipName };
  if (typeof module !== "undefined" && module.exports) module.exports = root.LogZip;
})(typeof globalThis !== "undefined" ? globalThis : this);
