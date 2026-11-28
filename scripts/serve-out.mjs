/**
 * Minimal static server for previewing the production build locally
 * (`npm run preview`). Mirrors typical static hosts: clean URLs
 * (/dashboard → dashboard.html), 404.html for unknown paths.
 * Service workers need http://localhost or HTTPS — this serves localhost.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const ROOT = "out";
const PORT = Number(process.env.PORT ?? 3000);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

async function resolveFile(pathname) {
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "");
  const candidates = [join(ROOT, safe), join(ROOT, `${safe}.html`), join(ROOT, safe, "index.html")];
  for (const candidate of candidates) {
    try {
      if ((await stat(candidate)).isFile()) return candidate;
    } catch {
      // try next
    }
  }
  return null;
}

createServer(async (request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost");
  const file = await resolveFile(pathname);
  const path = file ?? join(ROOT, "404.html");
  response.writeHead(file ? 200 : 404, {
    "Content-Type": TYPES[extname(path)] ?? "application/octet-stream",
    "Cache-Control": pathname === "/sw.js" ? "no-cache" : "no-store",
  });
  response.end(await readFile(path));
}).listen(PORT, () => console.log(`Previewing ${ROOT}/ at http://localhost:${PORT}`));
