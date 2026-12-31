import ReactSharedInternals from 'shared/ReactSharedInternals';
export function cache<A extends unknown[], T>(fn: (...args) => T): (...args) => T {
  return function () {
    const dispatcher = ReactSharedInternals.A;
    if (dispatcher === null || dispatcher.cache === undefined) {
      return fn.apply(null, arguments);
    }
    return dispatcher.cache(fn, arguments) as unknown;
  };
}
export function cacheSignal(): null | AbortSignal {
  const dispatcher = ReactSharedInternals.A;
  return dispatcher === null || dispatcher.cacheSignal === undefined ? null : dispatcher.cacheSignal();
}