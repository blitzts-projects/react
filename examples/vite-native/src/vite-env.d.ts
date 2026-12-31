interface ImportMeta {
  readonly env: {
    readonly VITE_APP_TITLE: string;
    readonly VITE_FROM_DEFINE: string;
  };
  readonly hot?: { accept(): void };
}
