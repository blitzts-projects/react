import { defineConfig, loadEnv } from "@rsbuild/core";
__RSBUILD_PLUGIN_IMPORT__

const { publicVars } = loadEnv({ prefixes: ["PUBLIC_"] });

export default defineConfig({
  __RSBUILD_PLUGINS__
  source: {
    entry: { index: "./src/main.__ENTRY_EXT__" },
    define: {
      ...publicVars,
      "import.meta.env.PUBLIC_FROM_DEFINE": '"configured-in-rsbuild"',
    },
  },
  resolve: {
    alias: { "@": "./src" },
  },
  output: {
    cssModules: { exportLocalsConvention: "camelCase" },
  },
  html: {
    template: "./index.html",
    title: process.env.PUBLIC_APP_TITLE || "__PROJECT_NAME__",
  },
});
