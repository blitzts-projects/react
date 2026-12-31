/** Static internals object: avoids the circular `react-dom` import in scriptc. */
export interface ReactDOMInternals {
  d: Record<string, (...args: unknown[]) => unknown>;
  p: number;
  findDOMNode: (componentOrElement: unknown) => unknown;
}

const ReactDOMSharedInternals: ReactDOMInternals = {
  d: {},
  p: 0,
  findDOMNode: () => null,
};

export default ReactDOMSharedInternals;
