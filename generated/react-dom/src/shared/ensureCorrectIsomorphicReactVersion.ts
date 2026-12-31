import reactDOMPackageVersion from 'shared/ReactVersion';
import * as IsomorphicReactPackage from 'react';
export function ensureCorrectIsomorphicReactVersion() {
  const isomorphicReactPackageVersion = IsomorphicReactPackage.version;
  if (isomorphicReactPackageVersion !== reactDOMPackageVersion) {
    throw new Error('Incompatible React versions: The "react" and "react-dom" packages must ' + 'have the exact same version. Instead got:\n' + `  - react:      ${isomorphicReactPackageVersion}\n` + `  - react-dom:  ${reactDOMPackageVersion}\n` + 'Learn more: https://react.dev/warnings/version-mismatch');
  }
}