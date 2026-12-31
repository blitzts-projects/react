const badgeFormat = '\x1b[0m\x1b[7m%c%s\x1b[0m%c';
const badgeStyle = 'background: #e6e6e6;' + 'background: light-dark(rgba(0,0,0,0.1), rgba(255,255,255,0.25));' + 'color: #000000;' + 'color: light-dark(#000000, #ffffff);' + 'border-radius: 2px';
const padLength = 1;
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
  const style = args[offset + 1];
  const badge = args[offset + 2];
  if (typeof format === 'string' && format.startsWith(badgeFormat) && style === badgeStyle && typeof badge === 'string') {
    let unbadgedFormat = format.slice(badgeFormat.length);
    if (unbadgedFormat[0] === ' ') {
      unbadgedFormat = unbadgedFormat.slice(1);
    }
    args.splice(offset, 4, unbadgedFormat);
    return badge.slice(padLength, badge.length - padLength);
  }
  return null;
}