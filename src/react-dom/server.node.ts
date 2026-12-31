import ReactVersion from 'shared/ReactVersion';
export { ReactVersion as version };
export function renderToString() {
  return require('./src/server/ReactDOMLegacyServerNode').renderToString.apply(this, arguments);
}
export function renderToStaticMarkup() {
  return require('./src/server/ReactDOMLegacyServerNode').renderToStaticMarkup.apply(this, arguments);
}
export function renderToPipeableStream() {
  return require('./src/server/react-dom-server.node').renderToPipeableStream.apply(this, arguments);
}
export function resumeToPipeableStream() {
  return require('./src/server/react-dom-server.node').resumeToPipeableStream.apply(this, arguments);
}
export function renderToReadableStream() {
  return require('./src/server/react-dom-server.node').renderToReadableStream.apply(this, arguments);
}
export function resume() {
  return require('./src/server/react-dom-server.node').resume.apply(this, arguments);
}