export {};
declare global {
  interface Console {
    timeStamp(label: string, start?: number, duration?: number, track?: string, group?: string, color?: string): void;
  }
}
