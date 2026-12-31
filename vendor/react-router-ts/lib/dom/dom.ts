// Trimmed from react-router@8.5.5 (lib/dom/dom.ts) for @blitzts/react-router.

type LimitedMouseEvent = Pick<
  MouseEvent,
  "button" | "metaKey" | "altKey" | "ctrlKey" | "shiftKey"
> & { currentTarget: Element | null };

function isModifiedEvent(event: LimitedMouseEvent) {
  return !!(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey);
}

export function shouldProcessLinkClick(
  event: LimitedMouseEvent,
  target?: string,
) {
  let element = event.currentTarget;
  return (
    event.button === 0 && // Ignore everything but left clicks
    (!target || target === "_self") && // Let browser handle "target=_blank" etc.
    !isModifiedEvent(event) && // Ignore clicks with modifier keys
    !(
      (element?.localName === "a" || element?.localName === "area") &&
      element.hasAttribute("href") &&
      element.hasAttribute("download")
    ) // Let the browser handle download links
  );
}

export type ParamKeyValuePair = [string, string];

export type URLSearchParamsInit =
  | string
  | ParamKeyValuePair[]
  | Record<string, string | string[]>
  | URLSearchParams;

/**
 * Creates a URLSearchParams object using the given initializer.
 *
 * This is identical to `new URLSearchParams(init)` except it also supports
 * arrays as values in the object form of the initializer instead of just
 * strings. This is convenient when you need multiple values for a given key,
 * but don't want to use an array initializer.
 *
 * @example
 * // Instead of:
 * let searchParams = new URLSearchParams([
 *   ["sort", "name"],
 *   ["sort", "price"],
 * ]);
 *
 * // You can do:
 * let searchParams = createSearchParams({
 *   sort: ["name", "price"],
 * });
 *
 * @public
 * @category Utils
 * @param init The value used to initialize the URL search parameters.
 * @returns A URLSearchParams object containing the initialized search
 * parameters.
 */
export function createSearchParams(
  init: URLSearchParamsInit = "",
): URLSearchParams {
  return new URLSearchParams(
    typeof init === "string" ||
      Array.isArray(init) ||
      init instanceof URLSearchParams
      ? init
      : Object.keys(init).reduce((memo, key) => {
          let value = init[key];
          return memo.concat(
            Array.isArray(value) ? value.map((v) => [key, v]) : [[key, value]],
          );
        }, [] as ParamKeyValuePair[]),
  );
}

export function getSearchParamsForLocation(
  locationSearch: string,
  defaultSearchParams: URLSearchParams | null,
) {
  let searchParams = createSearchParams(locationSearch);

  if (defaultSearchParams) {
    // Use `defaultSearchParams.forEach(...)` here instead of iterating of
    // `defaultSearchParams.keys()` to work-around a bug in Firefox related to
    // web extensions. Relevant Bugzilla tickets:
    // https://bugzilla.mozilla.org/show_bug.cgi?id=1414602
    // https://bugzilla.mozilla.org/show_bug.cgi?id=1023984
    defaultSearchParams.forEach((_, key) => {
      if (!searchParams.has(key)) {
        defaultSearchParams.getAll(key).forEach((value) => {
          searchParams.append(key, value);
        });
      }
    });
  }

  return searchParams;
}
