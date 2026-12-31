/**
 * Minimal data-router type shim for the SPA-only build.
 *
 * The full `DataRouter` (createRouter / RouterProvider) is framework-mode
 * functionality and is not shipped. These types keep the trimmed client
 * context/hooks type-complete without pulling in server-runtime or fetch.
 */

export type RelativeRoutingType = "route" | "path";
export type RevalidationState = "idle" | "loading";

export interface StaticHandlerContext {
  [key: string]: unknown;
}

import type { Location } from "./history.ts";
import type { RouteMatch, RouteObject } from "./utils.ts";

export interface RouterState {
  loaderData: Record<string, unknown>;
  actionData: Record<string, unknown> | null;
  errors: Record<string, unknown> | null;
  navigation: {
    state: "idle" | "loading" | "submitting";
    location?: Location;
    formMethod?: string;
    formAction?: string;
    formEncType?: string;
    formData?: unknown;
    [key: string]: unknown;
  };
  revalidation: RevalidationState;
  fetchers: Map<string, unknown>;
  matches: RouteMatch<string, RouteObject>[];
  location: Location;
  basename: string;
  initialized: boolean;
  isStatic: boolean;
  renderFallback: boolean;
}

export interface Router {
  state: RouterState;
  routes: unknown[];
  navigate(to: unknown, opts?: Record<string, unknown>): void;
  match(path: unknown): RouteMatch<string, RouteObject>[] | null;
}

const invalidProtocols = ["javascript:", "data:", "vbscript:"];

export function hasInvalidProtocol(location: string): boolean {
  try {
    return invalidProtocols.includes(new URL(location).protocol);
  } catch {
    return false;
  }
}
