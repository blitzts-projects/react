/** Static internals object: avoids the circular `react` import in scriptc. */
export interface SharedInternals {
  H: unknown;
  A: unknown;
  T: unknown;
  S: unknown;
  G: unknown;
  C: unknown;
  asyncContext: unknown;
  getCurrentStack: () => unknown;
  TaintRegistryValues: unknown;
  TaintRegistryPendingRequests: unknown;
  TaintRegistryObjects: unknown;
  TaintRegistryByteLengths: unknown;
}

const ReactSharedInternals: SharedInternals = {
  H: null,
  A: null,
  T: null,
  S: null,
  G: null,
  C: null,
  asyncContext: null,
  getCurrentStack: () => null,
  TaintRegistryValues: null,
  TaintRegistryPendingRequests: null,
  TaintRegistryObjects: null,
  TaintRegistryByteLengths: null,
};

export default ReactSharedInternals;
