import type { NextConfig } from "next";

/**
 * Local-first app: no server code, every page is prerendered and all data
 * lives in the browser (IndexedDB). `output: "export"` produces plain static
 * files in `out/` that any static host can serve.
 *
 * Because there's no server, response headers (security, caching) are set
 * by the host — see `public/_headers` and the README.
 *
 * `cacheComponents` / `partialPrefetching` were removed: they rely on
 * Partial Prerendering, which static export doesn't support, and this app
 * has no server data for them to optimise.
 */
const nextConfig: NextConfig = {
  output: "export",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
