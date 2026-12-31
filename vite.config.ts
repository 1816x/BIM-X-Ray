import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
export default defineConfig({
  build: { license: true },
  plugins: [
    {
      name: "worker-license",
      generateBundle() {
        const pkg = JSON.parse(
          readFileSync("node_modules/web-ifc/package.json", "utf8"),
        );
        this.emitFile({
          type: "asset",
          fileName: "web-ifc-LICENSE.txt",
          source:
            "Unmodified web-ifc " +
            pkg.version +
            " (MPL-2.0)\nSource: https://github.com/ThatOpen/engine_web-ifc\n" +
            readFileSync("node_modules/web-ifc/LICENSE.md", "utf8"),
        });
      },
    },
  ],
});
