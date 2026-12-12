import { execFileSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import { crc32, createZip } from "@/simulation/log/zip";

// the reader the log analysis page loads (plain JS in public/)
const LogZip = require("../public/log-zip.js") as {
  readZip: (blob: Blob) => Promise<{ name: string; size: number; open: () => Promise<ReadableStream> }[]>;
  isZipName: (name: string) => boolean;
};

const text = async (stream: ReadableStream) => new Response(stream).text();

describe("log zip", () => {
  test("crc32 of a known string", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    // going on from a previous value gives the same as all at once
    const all = new TextEncoder().encode("hello world");
    expect(crc32(all.subarray(5), crc32(all.subarray(0, 5)))).toBe(crc32(all));
  });

  test("the reader gets back the entries the writer saved", async () => {
    const big = Array.from({ length: 20000 }, (_, i) => `${i};${(i * 0.37).toFixed(4)};ñandú\n`);
    const zip = await createZip([
      { name: "sim ABC log 1-20 settings.csv", parts: ["kind;name\n", "LOG;x\n"] },
      { name: "sim ABC log 1-20 creatures.csv", parts: big },
      { name: "sim ABC log 1-20.sim", parts: ['{"a":1}'] },
      { name: "empty.csv", parts: [] },
    ]);
    const entries = await LogZip.readZip(zip);
    expect(entries.map((e) => e.name)).toEqual([
      "sim ABC log 1-20 settings.csv", "sim ABC log 1-20 creatures.csv", "sim ABC log 1-20.sim", "empty.csv",
    ]);
    expect(await text(await entries[0].open())).toBe("kind;name\nLOG;x\n");
    expect(await text(await entries[1].open())).toBe(big.join(""));
    expect(entries[1].size).toBe(new TextEncoder().encode(big.join("")).length);
    expect(await text(await entries[2].open())).toBe('{"a":1}');
    expect(await text(await entries[3].open())).toBe("");
    // the CSV compresses well
    expect(zip.size).toBeLessThan(entries[1].size / 3);
    // compressing and reading back 20,000 lines can pass the default 5 s with every suite running
  }, 20000);

  test("the content is copied when the zip is started", async () => {
    const lines = ["a\n"];
    const zipping = createZip([{ name: "x.csv", parts: lines }]);
    lines.push("b\n");
    const [entry] = await LogZip.readZip(await zipping);
    expect(await text(await entry.open())).toBe("a\n");
  });

  test("a zip made by another tool is read too", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "logzip-"));
    try {
      fs.mkdirSync(path.join(dir, "log"));
      fs.writeFileSync(path.join(dir, "log", "species.csv"), "speciesId;alive\nabc;3\n".repeat(50));
      execFileSync("python3", ["-c", [
        "import zipfile,sys",
        "z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED)",
        "z.write(sys.argv[2]+'/log/species.csv','log/species.csv')",
        "z.writestr('log/','')",
        "z.writestr('stored.txt','plain',compress_type=zipfile.ZIP_STORED)",
        "z.close()",
      ].join("\n"), path.join(dir, "x.zip"), dir]);
      const entries = await LogZip.readZip(new Blob([new Uint8Array(fs.readFileSync(path.join(dir, "x.zip")))]));
      expect(entries.map((e) => e.name)).toEqual(["log/species.csv", "stored.txt"]);
      expect(await text(await entries[0].open())).toBe("speciesId;alive\nabc;3\n".repeat(50));
      expect(await text(await entries[1].open())).toBe("plain");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test("other files are not zips", async () => {
    expect(LogZip.isZipName("sim A log 1-2.ZIP")).toBe(true);
    expect(LogZip.isZipName("sim A log 1-2 species.csv")).toBe(false);
    await expect(LogZip.readZip(new Blob(["not a zip at all"]))).rejects.toThrow("not a zip");
  });
});
