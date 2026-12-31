/**
 * Minimal ambient declarations for strict type-checking of generated native TS
 * (`npm run native:check`). scriptc consumes the real @blitzts/* packages.
 */
declare module "@blitzts/dom" {
  export function init(opts: {
    html: string;
    css?: string;
    width?: number;
    height?: number;
    scale?: number;
  }): void;
}

declare module "@blitzts/react" {
  export function createElement(
    type: string | ((props: Record<string, unknown>) => unknown),
    config: Record<string, unknown> | null,
    ...children: unknown[]
  ): unknown;
  export const Fragment: symbol;
}
