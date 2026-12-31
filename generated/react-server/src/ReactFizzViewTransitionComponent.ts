import { ViewTransitionProps, ViewTransitionClass } from 'shared/ReactTypes';
import { TreeContext } from './ReactFizzTreeContext';
import { ResumableState } from './ReactFizzConfig';
import { getTreeId } from './ReactFizzTreeContext';
import { makeId } from './ReactFizzConfig';
export function getViewTransitionName(props: ViewTransitionProps, treeContext: TreeContext, resumableState: ResumableState): string {
  if (props.name != null && props.name !== 'auto') {
    return props.name;
  }
  const treeId = getTreeId(treeContext);
  return makeId(resumableState, treeId, 0);
}
function getClassNameByType(classByType: ViewTransitionClass | null | undefined): string | null | undefined {
  if (classByType == null || typeof classByType === 'string') {
    return classByType;
  }
  let className: string | null | undefined = null;
  const activeTypes = null;
  if (activeTypes !== null) {
    for (let i = 0; i < activeTypes.length; i++) {
      const match = classByType[activeTypes[i]];
      if (match != null) {
        if (match === 'none') {
          return 'none';
        }
        if (className == null) {
          className = match;
        } else {
          className += ' ' + match;
        }
      }
    }
  }
  if (className == null) {
    return classByType.default;
  }
  return className;
}
export function getViewTransitionClassName(defaultClass: ViewTransitionClass | null | undefined, eventClass: ViewTransitionClass | null | undefined): string | null | undefined {
  const className: string | null | undefined = getClassNameByType(defaultClass);
  const eventClassName: string | null | undefined = getClassNameByType(eventClass);
  if (eventClassName == null) {
    return className === 'auto' ? null : className;
  }
  if (eventClassName === 'auto') {
    return null;
  }
  return eventClassName;
}