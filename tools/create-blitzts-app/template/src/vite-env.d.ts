/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE: string;
  readonly VITE_FROM_DEFINE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
  readonly hot?: { accept(): void };
}
