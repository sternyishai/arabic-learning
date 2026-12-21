/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import rootPackage from "../../package.json";

// The release version (root package.json, bumped by semantic-release). It goes into the code as
// __APP_VERSION__ and into dist/version.json, so a page can tell whether production has a newer
// release than the one it is running (see src/shared/versionCheck.ts). Staging builds before the
// bump, so there the check can miss updates.
const BUILD_ID = rootPackage.version;

// base "./" makes every asset path relative, so the build works at
// https://<user>.github.io/<repo>/ without knowing the repo name.
export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(BUILD_ID) },
  plugins: [
    react(),
    {
      name: "version-file",
      apply: "build",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version: BUILD_ID }) });
      },
    },
  ],
  build: { outDir: "dist", emptyOutDir: true },
  test: { include: ["src/**/*.test.ts"] },
});
