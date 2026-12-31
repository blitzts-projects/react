export function validateLinkPropsForStyleResource(props: unknown): boolean {
  return false;
}
function propNamesListJoin(list: Array<string>, combinator: "and" | "or"): string {
  switch (list.length) {
    case 0:
      return '';
    case 1:
      return list[0];
    case 2:
      return list[0] + ' ' + combinator + ' ' + list[1];
    default:
      return list.slice(0, -1).join(', ') + ', ' + combinator + ' ' + list[list.length - 1];
  }
}
export function getValueDescriptorExpectingObjectForWarning(thing: unknown): string {
  return thing === null ? '`null`' : thing === undefined ? '`undefined`' : thing === '' ? 'an empty string' : `something with type "${typeof thing}"`;
}
export function getValueDescriptorExpectingEnumForWarning(thing: unknown): string {
  return thing === null ? '`null`' : thing === undefined ? '`undefined`' : thing === '' ? 'an empty string' : typeof thing === 'string' ? JSON.stringify(thing) : `something with type "${typeof thing}"`;
}