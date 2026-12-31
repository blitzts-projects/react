import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
__VITE_PLUGIN_IMPORT__

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root,
  __VITE_PLUGINS__
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  define: {
    "import.meta.env.VITE_FROM_DEFINE": '"configured-in-vite"',
  },
  css: {
    modules: { localsConvention: "camelCase" },
  },
  build: {
    rollupOptions: {
      input: fileURLToPath(new URL("./__NATIVE_ENTRY__", import.meta.url)),
    },
  },
});
