import { CrossOriginEnum, PreloadImplOptions, PreloadModuleImplOptions, PreinitStyleOptions, PreinitScriptOptions, PreinitModuleScriptOptions } from 'react-dom/src/shared/ReactDOMTypes';
import { emitHint, getHints, resolveRequest } from 'react-server/src/ReactFlightServer';
import ReactDOMSharedInternals from 'shared/ReactDOMSharedInternals';
const previousDispatcher = ReactDOMSharedInternals.d;
ReactDOMSharedInternals.d = {
  f: previousDispatcher.f,
  r: previousDispatcher.r,
  D: prefetchDNS,
  C: preconnect,
  L: preload,
  m: preloadModule,
  X: preinitScript,
  S: preinitStyle,
  M: preinitModuleScript
};
function prefetchDNS(href: string) {
  if (typeof href === 'string' && href) {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      const key = 'D|' + href;
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      emitHint(request, 'D', href);
    } else {
      previousDispatcher.D(href);
    }
  }
}
function preconnect(href: string, crossOrigin?: CrossOriginEnum | null | undefined) {
  if (typeof href === 'string') {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      const key = `C|${crossOrigin == null ? 'null' : crossOrigin}|${href}`;
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      if (typeof crossOrigin === 'string') {
        emitHint(request, 'C', [href, crossOrigin]);
      } else {
        emitHint(request, 'C', href);
      }
    } else {
      previousDispatcher.C(href, crossOrigin);
    }
  }
}
export function preload(href: string, as: string, options?: PreloadImplOptions | null | undefined) {
  if (typeof href === 'string') {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      let key = 'L';
      if (as === 'image' && options) {
        key += getImagePreloadKey(href, options.imageSrcSet, options.imageSizes);
      } else {
        key += `[${as}]${href}`;
      }
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      const trimmed = trimOptions(options);
      if (trimmed) {
        emitHint(request, 'L', [href, as, trimmed]);
      } else {
        emitHint(request, 'L', [href, as]);
      }
    } else {
      previousDispatcher.L(href, as, options);
    }
  }
}
export function preloadModule(href: string, options?: PreloadModuleImplOptions | null | undefined): void {
  if (typeof href === 'string') {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      const key = 'm|' + href;
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      const trimmed = trimOptions(options);
      if (trimmed) {
        return emitHint(request, 'm', [href, trimmed]);
      } else {
        return emitHint(request, 'm', href);
      }
    } else {
      previousDispatcher.m(href, options);
    }
  }
}
function preinitStyle(href: string, precedence: string | null | undefined, options?: PreinitStyleOptions | null | undefined) {
  if (typeof href === 'string') {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      const key = 'S|' + href;
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      const trimmed = trimOptions(options);
      if (trimmed) {
        return emitHint(request, 'S', [href, typeof precedence === 'string' ? precedence : 0, trimmed]);
      } else if (typeof precedence === 'string') {
        return emitHint(request, 'S', [href, precedence]);
      } else {
        return emitHint(request, 'S', href);
      }
    } else {
      previousDispatcher.S(href, precedence, options);
    }
  }
}
function preinitScript(src: string, options?: PreinitScriptOptions | null | undefined) {
  if (typeof src === 'string') {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      const key = 'X|' + src;
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      const trimmed = trimOptions(options);
      if (trimmed) {
        return emitHint(request, 'X', [src, trimmed]);
      } else {
        return emitHint(request, 'X', src);
      }
    } else {
      previousDispatcher.X(src, options);
    }
  }
}
function preinitModuleScript(src: string, options?: PreinitModuleScriptOptions | null | undefined) {
  if (typeof src === 'string') {
    const request = resolveRequest();
    if (request) {
      const hints = getHints(request);
      const key = 'M|' + src;
      if (hints.has(key)) {
        return;
      }
      hints.add(key);
      const trimmed = trimOptions(options);
      if (trimmed) {
        return emitHint(request, 'M', [src, trimmed]);
      } else {
        return emitHint(request, 'M', src);
      }
    } else {
      previousDispatcher.M(src, options);
    }
  }
}
function trimOptions<T extends PreloadImplOptions | PreloadModuleImplOptions | PreinitStyleOptions | PreinitScriptOptions | PreinitModuleScriptOptions>(options: T | null | undefined): T | null | undefined {
  if (options == null) return null;
  let hasProperties = false;
  const trimmed: T = {} as unknown;
  for (const key in options) {
    if (options[key] != null) {
      hasProperties = true;
      (trimmed as unknown)[key] = options[key];
    }
  }
  return hasProperties ? trimmed : null;
}
function getImagePreloadKey(href: string, imageSrcSet: string | null | undefined, imageSizes: string | null | undefined) {
  let uniquePart = '';
  if (typeof imageSrcSet === 'string' && imageSrcSet !== '') {
    uniquePart += '[' + imageSrcSet + ']';
    if (typeof imageSizes === 'string') {
      uniquePart += '[' + imageSizes + ']';
    }
  } else {
    uniquePart += '[][]' + href;
  }
  return `[image]${uniquePart}`;
}