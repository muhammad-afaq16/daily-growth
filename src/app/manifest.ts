import type { MetadataRoute } from "next";

// Generated once at build time (required for `output: "export"`).
export const dynamic = "force-static";

/** Web app manifest: makes the app installable (home screen, standalone window). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "My Daily Growth",
    short_name: "Daily Growth",
    description:
      "A private nightly checklist and journal for building discipline, character and consistency.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#faf9f6",
    theme_color: "#faf9f6",
    categories: ["lifestyle", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon (Android) to jump straight in.
    shortcuts: [
      {
        name: "Tonight's checklist",
        short_name: "Checklist",
        url: "/daily-checklist",
        icons: [{ src: "/icons/shortcut-96.png", sizes: "96x96", type: "image/png" }],
      },
      {
        name: "Write reflection",
        short_name: "Reflection",
        url: "/reflection",
        icons: [{ src: "/icons/shortcut-96.png", sizes: "96x96", type: "image/png" }],
      },
    ],
  };
}
