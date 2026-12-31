/**
 * Client-only replacements for framework-mode SSR/data-router helpers.
 *
 * Blitz has no SSR framework runtime, IntersectionObserver, or route prefetch
 * loader. These shims keep the trimmed client source's public API intact while
 * remaining statically analyzable under scriptc.
 */
import * as React from "./react.ts";

export type DiscoverBehavior = "render" | "none";
export type PrefetchBehavior = "intent" | "render" | "none" | "viewport";

export interface FrameworkContextObject {
  isSpaMode?: boolean;
  nonce?: string;
}

export const FrameworkContext = React.createContext<FrameworkContextObject | undefined>(undefined);
FrameworkContext.displayName = "FrameworkContext";

export function mergeRefs<T>(
  ...refs: Array<React.RefCallback<T> | React.RefObject<T | null> | null | undefined>
): React.RefCallback<T> {
  return (value) => {
    for (let i = 0; i < refs.length; i++) {
      const ref = refs[i];
      if (typeof ref === "function") ref(value);
      else if (ref != null) ref.current = value;
    }
  };
}

export function usePrefetchBehavior<T>(
  _prefetch: PrefetchBehavior,
  theirElementProps: Record<string, unknown>,
): [boolean, React.RefObject<HTMLAnchorElement | null>, Record<string, unknown>] {
  const ref = React.useRef<HTMLAnchorElement | null>(null);
  return [false, ref, theirElementProps];
}

export function PrefetchPageLinks(_props: { page: string }): null {
  return null;
}

export function toMetaRefreshUrl(location: string): string {
  let start = 0;
  while (location.charCodeAt(start) <= 32) start++;
  const trimmed = location.slice(start);
  return /^["']/.test(trimmed) ? `./${trimmed}` : trimmed;
}
