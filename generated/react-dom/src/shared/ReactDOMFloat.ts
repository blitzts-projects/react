import { PreconnectOptions, PreloadOptions, PreloadModuleOptions, PreinitOptions, PreinitModuleOptions } from './ReactDOMTypes';
import ReactDOMSharedInternals from 'shared/ReactDOMSharedInternals';
import { getCrossOriginString, getCrossOriginStringAs } from 'react-dom-bindings/src/shared/crossOriginStrings';
export function prefetchDNS(href: string) {
  if (typeof href === 'string') {
    ReactDOMSharedInternals.d.D(href);
  }
}
export function preconnect(href: string, options?: PreconnectOptions | null | undefined) {
  if (typeof href === 'string') {
    const crossOrigin = options ? getCrossOriginString(options.crossOrigin) : null;
    ReactDOMSharedInternals.d.C(href, crossOrigin);
  }
}
export function preload(href: string, options: PreloadOptions) {
  if (typeof href === 'string' && typeof options === 'object' && options !== null && typeof options.as === 'string') {
    const as = options.as;
    const crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
    ReactDOMSharedInternals.d.L(href, as, {
      crossOrigin,
      integrity: typeof options.integrity === 'string' ? options.integrity : undefined,
      nonce: typeof options.nonce === 'string' ? options.nonce : undefined,
      type: typeof options.type === 'string' ? options.type : undefined,
      fetchPriority: typeof options.fetchPriority === 'string' ? options.fetchPriority : undefined,
      referrerPolicy: typeof options.referrerPolicy === 'string' ? options.referrerPolicy : undefined,
      imageSrcSet: typeof options.imageSrcSet === 'string' ? options.imageSrcSet : undefined,
      imageSizes: typeof options.imageSizes === 'string' ? options.imageSizes : undefined,
      media: typeof options.media === 'string' ? options.media : undefined
    });
  }
}
export function preloadModule(href: string, options?: PreloadModuleOptions | null | undefined) {
  if (typeof href === 'string') {
    if (options) {
      const crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
      ReactDOMSharedInternals.d.m(href, {
        as: typeof options.as === 'string' && options.as !== 'script' ? options.as : undefined,
        crossOrigin,
        integrity: typeof options.integrity === 'string' ? options.integrity : undefined,
        nonce: typeof options.nonce === 'string' ? options.nonce : undefined,
        fetchPriority: typeof options.fetchPriority === 'string' ? options.fetchPriority : undefined
      });
    } else {
      ReactDOMSharedInternals.d.m(href);
    }
  }
}
export function preinit(href: string, options: PreinitOptions) {
  if (typeof href === 'string' && options && typeof options.as === 'string') {
    const as = options.as;
    const crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
    const integrity = typeof options.integrity === 'string' ? options.integrity : undefined;
    const fetchPriority = typeof options.fetchPriority === 'string' ? options.fetchPriority : undefined;
    if (as === 'style') {
      ReactDOMSharedInternals.d.S(href, typeof options.precedence === 'string' ? options.precedence : undefined, {
        crossOrigin,
        integrity,
        fetchPriority
      });
    } else if (as === 'script') {
      ReactDOMSharedInternals.d.X(href, {
        crossOrigin,
        integrity,
        fetchPriority,
        nonce: typeof options.nonce === 'string' ? options.nonce : undefined
      });
    }
  }
}
export function preinitModule(href: string, options?: PreinitModuleOptions | null | undefined) {
  if (typeof href === 'string') {
    if (typeof options === 'object' && options !== null) {
      if (options.as == null || options.as === 'script') {
        const crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
        ReactDOMSharedInternals.d.M(href, {
          crossOrigin,
          integrity: typeof options.integrity === 'string' ? options.integrity : undefined,
          nonce: typeof options.nonce === 'string' ? options.nonce : undefined,
          fetchPriority: typeof options.fetchPriority === 'string' ? options.fetchPriority : undefined
        });
      }
    } else if (options == null) {
      ReactDOMSharedInternals.d.M(href);
    }
  }
}
function getValueDescriptorExpectingObjectForWarning(thing: unknown): string {
  return thing === null ? '`null`' : thing === undefined ? '`undefined`' : thing === '' ? 'an empty string' : `something with type "${typeof thing}"`;
}
function getValueDescriptorExpectingEnumForWarning(thing: unknown): string {
  return thing === null ? '`null`' : thing === undefined ? '`undefined`' : thing === '' ? 'an empty string' : typeof thing === 'string' ? JSON.stringify(thing) : typeof thing === 'number' ? '`' + thing + '`' : `something with type "${typeof thing}"`;
}