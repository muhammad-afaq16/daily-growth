/**
 * Generates the app icons from one SVG design (run once; outputs are committed):
 *   node scripts/generate-icons.mjs
 *
 * Uses `sharp`, which Next.js already installs for image optimisation, so no
 * extra dependency is added.
 */
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const BRAND = "#1c6d51"; // --primary (light)
const INK = "#f4fcf8"; // --primary-foreground

// Lucide "sprout" (24×24, stroke-based) — same mark as the in-app logo.
const SPROUT = [
  "M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3",
  "M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4",
  "M5 21h14",
];

/**
 * @param {{ rounded: boolean, glyph: number }} options
 *   rounded: rounded-square "any" icon vs full-bleed square (maskable / Apple)
 *   glyph: glyph size as a fraction of the canvas (maskable must stay inside the 80% safe zone)
 */
function svg({ rounded, glyph }) {
  const size = 512;
  const g = size * glyph;
  const offset = (size - g) / 2;
  const scale = g / 24;
  const paths = SPROUT.map((d) => `<path d="${d}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" ${rounded ? `rx="${size * 0.22}"` : ""} fill="${BRAND}"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</g>
</svg>
`;
}

const any = svg({ rounded: true, glyph: 0.62 });
const fullBleed = svg({ rounded: false, glyph: 0.5 });

await mkdir("public/icons", { recursive: true });
await writeFile("src/app/icon.svg", any); // favicon (Next.js file convention)

const png = (source, size, file) => sharp(Buffer.from(source)).resize(size, size).png().toFile(file);
await Promise.all([
  png(any, 192, "public/icons/icon-192.png"),
  png(any, 512, "public/icons/icon-512.png"),
  png(fullBleed, 512, "public/icons/icon-maskable-512.png"),
  png(fullBleed, 180, "src/app/apple-icon.png"), // iOS rounds corners itself
  png(any, 96, "public/icons/shortcut-96.png"),
]);
console.log("Icons generated.");
