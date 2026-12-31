const badgeFormat = '\x1b[0m\x1b[7m%c%s\x1b[0m%c';
const badgeStyle = 'background: #e6e6e6;' + 'background: light-dark(rgba(0,0,0,0.1), rgba(255,255,255,0.25));' + 'color: #000000;' + 'color: light-dark(#000000, #ffffff);' + 'border-radius: 2px';
const resetStyle = '';
const pad = ' ';
const bind = Function.prototype.bind;
export function bindToConsole(methodName: string, args: Array<unknown>, badgeName: string): () => unknown {
  let offset = 0;
  switch (methodName) {
    case 'dir':
    case 'dirxml':
    case 'groupEnd':
    case 'table':
      {
        return bind.apply(console[methodName], [console].concat(args));
      }
    case 'assert':
      {
        offset = 1;
      }
  }
  const newArgs = args.slice(0);
  if (typeof newArgs[offset] === 'string') {
    newArgs.splice(offset, 1, badgeFormat + ' ' + newArgs[offset], badgeStyle, pad + badgeName + pad, resetStyle);
  } else {
    newArgs.splice(offset, 0, badgeFormat, badgeStyle, pad + badgeName + pad, resetStyle);
  }
  newArgs.unshift(console);
  return bind.apply(console[methodName], newArgs);
}