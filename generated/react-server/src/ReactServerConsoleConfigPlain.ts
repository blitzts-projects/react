const badgeFormat = '[%s]';
const padLength = 1;
const pad = ' ';
export function unbadgeConsole(methodName: string, args: Array<unknown>): null | string {
  let offset = 0;
  switch (methodName) {
    case 'dir':
    case 'dirxml':
    case 'groupEnd':
    case 'table':
      {
        return null;
      }
    case 'assert':
      {
        offset = 1;
      }
  }
  const format = args[offset];
  const badge = args[offset + 1];
  if (typeof format === 'string' && format.startsWith(badgeFormat) && typeof badge === 'string' && badge.startsWith(pad) && badge.endsWith(pad)) {
    let unbadgedFormat = format.slice(badgeFormat.length);
    if (unbadgedFormat[0] === ' ') {
      unbadgedFormat = unbadgedFormat.slice(1);
    }
    args.splice(offset, 4, unbadgedFormat);
    return badge.slice(padLength, badge.length - padLength);
  }
  return null;
}