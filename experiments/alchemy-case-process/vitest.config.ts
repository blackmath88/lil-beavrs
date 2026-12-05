import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const parentRoot = fileURLToPath(new URL("../../bounty-suite/", import.meta.url));

// Same redirect as parent-effect.hooks.mjs: the parent's bare `effect`
// imports run on the version its lockfile pins (effect 4.1.4 as `effect-parent`).
export default defineConfig({
  plugins: [
    {
      name: "parent-effect",
      enforce: "pre",
      resolveId(source, importer) {
        if (importer?.startsWith(parentRoot) && (source === "effect" || source.startsWith("effect/")))
          return this.resolve(source.replace(/^effect/, "effect-parent"), fileURLToPath(import.meta.url), {
            skipSelf: true,
          });
        return null;
      },
    },
  ],
  test: { include: ["*.test.ts"] },
});
