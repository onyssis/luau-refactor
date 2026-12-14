import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
const cli = resolve(
  process.argv[2] || "scripts/analyze.cjs",
);
const dir = mkdtempSync(join(tmpdir(), "luau-tests-"));
function run(status, ...args) {
  const r = spawnSync(process.execPath, [cli, ...args], {
    cwd: dir,
    encoding: "utf8",
    timeout: 20000,
  });
  assert.equal(r.status, status, r.stderr);
  if (status !== 2) return JSON.parse(r.stdout);
}
function write(name, s) {
  writeFileSync(join(dir, name), s);
}
try {
  const broken = '--!strict\nlocal level: number = "5"\nreturn level';
  write("a.luau", broken);
  write("b.lua", "local unused = 8\nprint(4)\nprint(4)");
  const first = run(1, ".");
  assert.deepEqual(first.counts, { error: 1, warning: 1, info: 2 });
  assert.equal(first.issues[0].line, 2);
  write("base.json", JSON.stringify(first));
  write("a.luau", "\n" + broken);
  write("b.lua", "local unused = 8\nprint(4)");
  const shifted = run(1, "--compare", "base.json", ".");
  assert.equal(shifted.diff.added.length, 0);
  assert.equal(shifted.diff.resolved.length, 1);
  write("base.json", Buffer.from("\uFEFF" + JSON.stringify(first), "utf16le"));
  write("a.luau", broken.replace('"5"', "5"));
  write("b.lua", "return 4");
  const fixed = run(0, "--compare", "base.json", ".");
  assert.equal(fixed.diff.resolved.length, 4);
  assert.equal(fixed.issues.length, 0);
  write("b.lua", "local =");
  assert.ok(run(1, "--compare", "base.json", ".").diff.added.length);
  run(2, "--compare", "base.json", "a.luau");
  write("a.luau", "a".repeat(300001));
  run(2, "a.luau");
  console.log("Headless tests passed");
} finally {
  rmSync(dir, { recursive: true, force: true });
}


