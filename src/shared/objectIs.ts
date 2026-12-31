function is(x: unknown, y: unknown) {
  return x === y && (x !== 0 || 1 / x === 1 / y) || x !== x && y !== y;
}
const objectIs: (x: unknown, y: unknown) => boolean = typeof Object.is === 'function' ? Object.is : is;
export default objectIs;