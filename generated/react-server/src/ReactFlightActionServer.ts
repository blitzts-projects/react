import { ReactFormState } from 'shared/ReactTypes';
import { ServerManifest, ClientReference as ServerReference } from 'react-client/src/ReactFlightClientConfig';
import { resolveServerReference, preloadModule, requireModule } from 'react-client/src/ReactFlightClientConfig';
import { createResponse, close, getRoot, MAX_BOUND_ARGS } from './ReactFlightReplyServer';
type ServerReferenceId = unknown;
function bindArgs(fn: unknown, args: unknown) {
  if (args.length > MAX_BOUND_ARGS) {
    throw new Error('Server Function has too many bound arguments. Received ' + args.length + ' but the limit is ' + MAX_BOUND_ARGS + '.');
  }
  return fn.bind.apply(fn, [null].concat(args));
}
function loadServerReference<T>(bundlerConfig: ServerManifest, metaData: {
  id: ServerReferenceId;
  bound: null | Promise<Array<unknown>>;
}): Promise<T> {
  const id: ServerReferenceId = metaData.id;
  if (typeof id !== 'string') {
    return null as unknown;
  }
  const serverReference: ServerReference<T> = resolveServerReference<unknown>(bundlerConfig, id);
  const preloadPromise = preloadModule(serverReference);
  const bound = metaData.bound;
  if (bound instanceof Promise) {
    return Promise.all([bound as unknown, preloadPromise]).then(([args]: Array<unknown>) => bindArgs(requireModule(serverReference), args));
  } else if (preloadPromise) {
    return Promise.resolve(preloadPromise).then(() => requireModule(serverReference));
  } else {
    return Promise.resolve(requireModule(serverReference));
  }
}
function decodeBoundActionMetaData(body: FormData, serverManifest: ServerManifest, formFieldPrefix: string, arraySizeLimit: void | number): {
  id: ServerReferenceId;
  bound: null | Promise<Array<unknown>>;
} {
  const actionResponse = createResponse(serverManifest, formFieldPrefix, undefined, body, arraySizeLimit);
  close(actionResponse);
  const refPromise = getRoot<{
    id: ServerReferenceId;
    bound: null | Promise<Array<unknown>>;
  }>(actionResponse);
  refPromise.then(() => {});
  if (refPromise.status !== 'fulfilled') {
    throw refPromise.reason;
  }
  return refPromise.value;
}
export function decodeAction<T>(body: FormData, serverManifest: ServerManifest): Promise<() => T> | null {
  const formData = new FormData();
  let maybeActionKey: null | string = null;
  body.forEach((value: string | File, key: string) => {
    if (!key.startsWith('$ACTION_')) {
      formData.append(key, value);
    } else if (key.startsWith('$ACTION_REF_')) {
      maybeActionKey = key;
    } else if (key.startsWith('$ACTION_ID_')) {
      maybeActionKey = key;
    }
  });
  if (maybeActionKey === null) {
    return null;
  }
  const actionKey = maybeActionKey;
  let action: Promise<(formData: FormData) => T> | null = null;
  if (actionKey.startsWith('$ACTION_REF_')) {
    const formFieldPrefix = '$ACTION_' + actionKey.slice('$ACTION_REF_'.length) + ':';
    const metaData = decodeBoundActionMetaData(body, serverManifest, formFieldPrefix);
    action = loadServerReference(serverManifest, metaData);
  } else if (actionKey.startsWith('$ACTION_ID_')) {
    const id = actionKey.slice('$ACTION_ID_'.length);
    action = loadServerReference(serverManifest, {
      id,
      bound: null
    });
  } else {
    throw new Error('Cannot handle action key. This is a bug in React.');
  }
  return action.then(fn => fn.bind(null, formData));
}
export function decodeFormState<S>(actionResult: S, body: FormData, serverManifest: ServerManifest): Promise<ReactFormState<S, ServerReferenceId> | null> {
  const keyPath = body.get('$ACTION_KEY');
  if (typeof keyPath !== 'string') {
    return Promise.resolve(null);
  }
  let actionKey: null | string = null;
  body.forEach((value: string | File, key: string) => {
    if (key.startsWith('$ACTION_REF_')) {
      actionKey = key;
    }
  });
  if (actionKey === null) {
    return Promise.resolve(null);
  }
  const formFieldPrefix = '$ACTION_' + actionKey.slice('$ACTION_REF_'.length) + ':';
  const metaData = decodeBoundActionMetaData(body, serverManifest, formFieldPrefix);
  const referenceId = metaData.id;
  return Promise.resolve(metaData.bound).then(bound => {
    if (bound === null) {
      return null;
    }
    const boundArity = bound.length - 1;
    return [actionResult, keyPath, referenceId, boundArity];
  });
}