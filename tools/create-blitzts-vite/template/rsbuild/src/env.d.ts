/// <reference types="@rsbuild/core/types" />

interface ImportMetaEnv {
  readonly PUBLIC_APP_TITLE: string;
  readonly PUBLIC_FROM_DEFINE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
  readonly webpackHot?: { accept(): void };
}

declare namespace NodeJS {
  interface ProcessEnv {
    readonly PUBLIC_FROM_DEFINE: string;
  }
}
