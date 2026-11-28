/**
 * Post-build step: writes out/sw.js with the list of every exported file and
 * a version derived from their contents (so each deploy gets a fresh cache,
 * and an unchanged build keeps the same one).
 */
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const OUT = "out";
const EXCLUDE = [/^sw\.js$/, /\.map$/, /^_headers$/, /^_redirects$/, /^design-system/];

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? walk(path) : [path];
    })
  );
  return files.flat();
}

const files = (await walk(OUT))
  .map((path) => relative(OUT, path).split(sep).join("/"))
  .filter((path) => !EXCLUDE.some((pattern) => pattern.test(path)))
  .sort();

const hash = createHash("sha256");
const urls = [];
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(join(OUT, file)));
  if (file === "index.html") urls.push("/");
  else if (file.endsWith(".html")) urls.push(`/${file.slice(0, -".html".length)}`); // clean URL, as navigated
  else urls.push(`/${file}`);
}
const version = hash.digest("hex").slice(0, 12);

const template = await readFile("scripts/sw-template.js", "utf8");
const sw = template
  .replace('"__VERSION__"', JSON.stringify(version))
  .replace("__PRECACHE__", JSON.stringify(urls, null, 2));
await writeFile(join(OUT, "sw.js"), sw);

const bytes = (await Promise.all(files.map((f) => readFile(join(OUT, f))))).reduce((n, b) => n + b.length, 0);
console.log(`sw.js: ${urls.length} files precached (${(bytes / 1024).toFixed(0)} KB), version ${version}`);
