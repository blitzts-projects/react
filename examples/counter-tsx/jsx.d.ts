/** Minimal classic JSX surface for scriptc (`"jsx": "react"`, `"jsxFactory": "createElement"`). */
declare namespace JSX {
  type Element = unknown;
  interface IntrinsicElements {
    [tagName: string]: Record<string, unknown>;
  }
}
