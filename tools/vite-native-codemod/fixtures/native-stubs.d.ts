/** Minimal package stubs for strict tsc checks of generated native examples. */
declare module "@blitzts/react" {
  export function createElement(
    type: string | ((props: Record<string, unknown>) => unknown),
    config: Record<string, unknown> | null,
    ...children: unknown[]
  ): unknown;
}
declare module "@blitzts/dom" {
  export function init(opts: {
    html: string;
    css?: string;
    width?: number;
    height?: number;
    scale?: number;
  }): void;
}
