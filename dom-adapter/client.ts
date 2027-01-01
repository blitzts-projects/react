/** ReactDOM client entry bound to @blitzts/dom (Blitz C ABI). */
import { Reconciler, createPortal } from "@blitzts/react";
import type { BlitzNode } from "@blitzts/dom";
import { DOMHostConfig, createDOMContainer } from "./host-config.ts";

const reconciler = Reconciler(DOMHostConfig as unknown as Record<string, unknown>);

export interface Root {
  render(children: unknown): void;
  unmount(): void;
}

const onUncaughtError = (error: unknown): void => { throw error; };
const onCaughtError = (error: unknown): void => { throw error; };
const onRecoverableError = (error: unknown): void => { console.error(error); };
const onDefaultTransitionIndicator = (): (() => void) => () => {};

export function createRoot(container: BlitzNode): Root {
  const panContainer = createDOMContainer(container);
  const root = reconciler.createContainer(
    panContainer,
    1, // ConcurrentRoot
    null,
    false,
    null,
    "",
    onUncaughtError,
    onCaughtError,
    onRecoverableError,
    onDefaultTransitionIndicator,
    null,
  );
  return {
    render(children: unknown): void {
      // Blitz native apps have no browser event loop to drive React's
      // concurrent scheduler; flushSync lets unmodified Vite entries
      // (`createRoot(...).render(<App />)`) paint on the first tick.
      flushSync(() => {
        reconciler.updateContainer(children as unknown as Parameters<typeof reconciler.updateContainer>[0], root, null, null);
      });
    },
    unmount(): void {
      reconciler.updateContainer(null, root, null, null);
    },
  };
}

export function hydrateRoot(container: BlitzNode, children: unknown): Root {
  const root = createRoot(container);
  root.render(children);
  return root;
}

export function flushSync<T>(fn: () => T): T {
  return reconciler.flushSync(fn as () => unknown) as T;
}

export { createPortal };
export const version = "19.3.3";
