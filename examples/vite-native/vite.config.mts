import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

export default {
  root,
  resolve: {
    alias: { "@": new URL("./src", import.meta.url).pathname },
  },
  define: {
    "import.meta.env.VITE_FROM_DEFINE": '"configured-in-vite"',
  },
  css: {
    modules: { localsConvention: "camelCase" },
  },
  build: {
    rollupOptions: {
      input: new URL("./src/main.tsx", import.meta.url).pathname,
    },
  },
};
