/**
 * Workaround for a Next.js 16.4 static-export quirk (re-check when upgrading):
 * the exporter writes segment prefetch files as nested folders, e.g.
 *   out/dashboard/__next.dashboard/__PAGE__.txt
 * but the client requests the flat, dot-joined name:
 *   /dashboard/__next.dashboard.__PAGE__.txt
 * Without this, every link prefetch 404s (navigation still works, it just
 * falls back to a full page load). We copy each file to the flat name too.
 */
import { copyFile, readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const OUT = "out";

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.filter((e) => e.isDirectory()).map((e) => walk(join(dir, e.name)))
  );
  return [
    ...entries.filter((e) => e.isDirectory()).map((e) => join(dir, e.name)),
    ...nested.flat(),
  ];
}

async function filesIn(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((e) => (e.isDirectory() ? filesIn(join(dir, e.name)) : [join(dir, e.name)]))
  );
  return nested.flat();
}

let copied = 0;
const segmentDirs = (await walk(OUT)).filter((dir) => dir.split(sep).at(-1)?.startsWith("__next."));
for (const dir of segmentDirs) {
  const parent = join(dir, "..");
  const prefix = dir.split(sep).at(-1);
  for (const file of await filesIn(dir)) {
    const flat = `${prefix}.${relative(dir, file).split(sep).join(".")}`;
    await copyFile(file, join(parent, flat));
    copied += 1;
  }
}
console.log(`fix-export-segments: ${copied} segment files flattened`);
