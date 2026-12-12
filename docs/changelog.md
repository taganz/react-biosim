# Changelog

The version of the app is the `version` of `package.json`. It is written in the files the app saves (`appVersion` in `.sim` files and in species files), so a file tells which version made it, and importing species from an older version warns that their brains may behave differently.

When to raise it:

- **Minor** (0.1.0 → 0.2.0): a change to what a genome does, so the same species would behave differently. For example: the range or meaning of a sensor, what an action does or what it costs, energy, mass, metabolism, reproduction or death, or how genes are decoded into a network.
- **Patch** (0.1.0 → 0.1.1): fixes and interface changes that leave every brain as it was. Not every patch needs an entry here.
- **Major**: only if files of older versions stop making sense.

Raise it with `npm version minor --no-git-tag-version` (or `patch`), and add an entry at the top of this page in the same commit. A test (`__tests__/appVersion.test.ts`) checks that the first entry is the version of `package.json`.

Each entry lists what changes for brains and species first, then the rest.

## 0.1.0

The first numbered version. Files saved before it have no `appVersion`, and species files start recording it with this version. Older files are treated as 0.1.0 or earlier.
