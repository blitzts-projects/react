declare var __REACT_DEVTOOLS_GLOBAL_HOOK__: unknown | void;
export function injectInternals(internals: unknown): boolean {
  if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === 'undefined') {
    return false;
  }
  const hook = __REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (hook.isDisabled) {
    return true;
  }
  if (!hook.supportsFlight) {
    return true;
  }
  try {
    hook.inject(internals);
  } catch (err) {}
  if (hook.checkDCE) {
    return true;
  } else {
    return false;
  }
}