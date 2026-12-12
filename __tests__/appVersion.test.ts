import fs from "fs";
import path from "path";
import packageJson from "../package.json";
import { APP_VERSION, compareVersions, isOlderVersion } from "@/simulation/appVersion";

describe("app version", () => {
  it("is the version of package.json", () => {
    expect(APP_VERSION).toBe(packageJson.version);
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("has its entry at the top of the changelog", () => {
    const changelog = fs.readFileSync(path.join(__dirname, "../docs/changelog.md"), "utf-8");
    const first = changelog.match(/^## (\S+)/m)?.[1];
    // raise the version in package.json and add its entry to docs/changelog.md in the same commit
    expect(first).toBe(APP_VERSION);
  });

  it("compares versions number by number", () => {
    expect(compareVersions("0.2.0", "0.10.0")).toBeLessThan(0);
    expect(compareVersions("1.0.0", "0.9.9")).toBeGreaterThan(0);
    expect(compareVersions("0.1.0", "0.1.0")).toBe(0);
    expect(compareVersions("0.1", "0.1.0")).toBe(0);
  });

  it("tells an older version, and treats a file with no version as older", () => {
    expect(isOlderVersion("0.0.9", "0.1.0")).toBe(true);
    expect(isOlderVersion("0.1.0", "0.1.0")).toBe(false);
    expect(isOlderVersion("0.2.0", "0.1.0")).toBe(false);
    expect(isOlderVersion(undefined, "0.2.0")).toBe(true);
    // with no version there is nothing older than the first numbered one
    expect(isOlderVersion(undefined, "0.1.0")).toBe(false);
    expect(isOlderVersion("not a version", "0.2.0")).toBe(true);
  });
});
