import ReactVersion from 'shared/ReactVersion';
export { ReactVersion as version };
export function renderToReadableStream() {
  return require('./src/server/react-dom-server.bun').renderToReadableStream.apply(this, arguments);
}
export function renderToString() {
  return require('./src/server/ReactDOMLegacyServerBrowser').renderToString.apply(this, arguments);
}
export function renderToStaticMarkup() {
  return require('./src/server/ReactDOMLegacyServerBrowser').renderToStaticMarkup.apply(this, arguments);
}
export function resume() {
  return require('./src/server/react-dom-server.bun').resume.apply(this, arguments);
}
export function renderToPipeableStream() {
  return require('./src/server/react-dom-server.bun').renderToPipeableStream.apply(this, arguments);
}
export function resumeToPipeableStream() {
  return require('./src/server/react-dom-server.bun').resumeToPipeableStream.apply(this, arguments);
}