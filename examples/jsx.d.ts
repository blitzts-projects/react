/**
 * Minimal JSX type surface for scriptc's classic JSX lowering
 * (`"jsx": "react"`, `"jsxFactory": "createElement"`, `"jsxFragmentFactory": "Fragment"`).
 *
 * Intrinsic elements are typed as plain attribute bags so that TypeScript and
 * scriptc can type-check JSX without pulling in the DOM lib (scriptc has no DOM).
 */
import type { ReactNode } from "./runtime/react.ts";

declare global {
  namespace JSX {
    type Element = ReactNode;
    interface IntrinsicElements {
      [tagName: string]: Record<string, unknown>;
    }
  }
}
