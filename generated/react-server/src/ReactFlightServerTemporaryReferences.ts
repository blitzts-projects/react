const TEMPORARY_REFERENCE_TAG = Symbol.for('react.temporary.reference');
export type TemporaryReferenceSet = WeakMap<TemporaryReference<unknown>, string>;
export interface TemporaryReference<T> {}
export function createTemporaryReferenceSet(): TemporaryReferenceSet {
  return new WeakMap();
}
export function isOpaqueTemporaryReference(reference: unknown): boolean {
  return reference.$$typeof === TEMPORARY_REFERENCE_TAG;
}
export function resolveTemporaryReference<T>(temporaryReferences: TemporaryReferenceSet, temporaryReference: TemporaryReference<T>): void | string {
  return temporaryReferences.get(temporaryReference);
}
const proxyHandlers: Proxy$traps<unknown> = {
  get: function (target: unknown, name: string | symbol, receiver: Proxy<unknown>) {
    switch (name) {
      case '$$typeof':
        return target.$$typeof;
      case 'name':
        return undefined;
      case 'displayName':
        return undefined;
      case 'defaultProps':
        return undefined;
      case '_debugInfo':
        return undefined;
      case 'toJSON':
        return undefined;
      case Symbol.toPrimitive:
        return Object.prototype[Symbol.toPrimitive];
      case Symbol.toStringTag:
        return Object.prototype[Symbol.toStringTag];
      case 'Provider':
        return receiver;
      case 'then':
        return undefined;
    }
    throw new Error(`Cannot access ${String(name)} on the server. ` + 'You cannot dot into a temporary client reference from a server component. ' + 'You can only pass the value through to the client.');
  },
  set: function () {
    throw new Error('Cannot assign to a temporary client reference from a server module.');
  }
};
export function createTemporaryReference<T>(temporaryReferences: TemporaryReferenceSet, id: string): TemporaryReference<T> {
  const reference: TemporaryReference<unknown> = Object.defineProperties(function () {
    throw new Error(`Attempted to call a temporary Client Reference from the server but it is on the client. ` + `It's not possible to invoke a client function from the server, it can ` + `only be rendered as a Component or passed to props of a Client Component.`);
  } as unknown, {
    $$typeof: {
      value: TEMPORARY_REFERENCE_TAG
    }
  });
  const wrapper = new Proxy(reference, proxyHandlers);
  registerTemporaryReference(temporaryReferences, wrapper, id);
  return wrapper;
}
export function registerTemporaryReference(temporaryReferences: TemporaryReferenceSet, object: TemporaryReference<unknown>, id: string): void {
  temporaryReferences.set(object, id);
}