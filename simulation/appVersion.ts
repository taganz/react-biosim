import packageJson from "../package.json";

/** the version of the app, from package.json, written in the files it saves. See docs/changelog.md */
export const APP_VERSION: string = packageJson.version;

/** the first numbered version: files with no version come from it or from before */
export const FIRST_APP_VERSION = "0.1.0";

/** the changelog, to link from the app */
export const CHANGELOG_URL = "https://github.com/taganz/react-biosim/blob/main/docs/changelog.md";

const parts = (version: string) => version.split(".").map((part) => Number.parseInt(part, 10) || 0);

/** negative if a is older than b, 0 if equal, positive if newer; missing parts count as 0 */
export function compareVersions(a: string, b: string): number {
  const [pa, pb] = [parts(a), parts(b)];
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * whether a file written with this version is older than the app: its brains may behave differently.
 * A file with no version (or one that cannot be read) is from FIRST_APP_VERSION or before.
 */
export function isOlderVersion(version: string | undefined, current: string = APP_VERSION): boolean {
  const known = version !== undefined && /^\d+(\.\d+)*$/.test(version) ? version : FIRST_APP_VERSION;
  return compareVersions(known, current) < 0;
}
