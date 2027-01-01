#!/usr/bin/env node
// Builds the bundled action entry points in dist/ using Bun.
//
// Bun resolves __dirname for bundled CommonJS modules at build time. The only
// such module in our dependency graph is @actions/tool-cache, whose Windows 7z
// helper is not used by this action. Defining __dirname explicitly keeps the
// committed bundles byte-for-byte reproducible regardless of the checkout path
// and prevents local paths from leaking into dist/.
import { spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(root, "dist");
const bunCommand = process.versions.bun ? process.execPath : "bun";
const args = [
  "build",
  "src/main.ts",
  "src/post.ts",
  "--outdir=dist",
  "--target=node",
  "--define",
  '__dirname="node_modules/@actions/tool-cache/lib"',
];

const result = spawnSync(bunCommand, args, {
  cwd: root,
  stdio: "inherit",
});

if (result.error) {
  console.error(`error: failed to run Bun: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

// Fail if machine-specific paths leak into the committed bundle.
const forbidden = [root, process.env.HOME].filter(Boolean);
for (const entry of await readdir(distDir)) {
  if (!entry.endsWith(".js")) {
    continue;
  }
  const content = await readFile(join(distDir, entry), "utf8");
  for (const value of forbidden) {
    if (content.includes(value)) {
      console.error(
        `error: dist/${entry} contains a machine-specific path: ${value}`,
      );
      process.exit(1);
    }
  }
}
