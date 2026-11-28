import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Note (Windows): run tests from PowerShell/cmd. Git Bash reports the drive as
// lowercase "c:", which makes Vitest load two copies of itself and fail.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    setupFiles: ["./src/test/setup.ts"],
  },
});
