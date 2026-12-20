#!/usr/bin/env node
/*
 * Cross-platform clean-restart entrypoint.
 *
 * Removes the broken .next cache + node_modules/.cache so webpack's
 * PackFileCacheStrategy can rebuild fresh, then spawns `next dev`.
 *
 * Use this only when the dev server starts throwing
 * `ENOENT .next/cache/webpack/server-development/*.pack.gz` errors
 * — that's the symptom of stale chunks after the folder was
 * partially removed while webpack still had a file handle open.
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const root = path.resolve(__dirname, "..");
const targets = [
  path.join(root, ".next"),
  path.join(root, "node_modules", ".cache"),
];

for (const t of targets) {
  if (fs.existsSync(t)) {
    try {
      fs.rmSync(t, { recursive: true, force: true });
      console.log(`[dev:cold] removed ${path.relative(root, t)}`);
    } catch (err) {
      console.warn(`[dev:cold] could not remove ${t}:`, err.message);
    }
  }
}

const child = spawn("npx", ["next", "dev"], {
  cwd: root,
  stdio: "inherit",
  shell: false,
});

child.on("exit", (code) => process.exit(code ?? 0));
