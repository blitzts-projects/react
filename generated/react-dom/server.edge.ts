import ReactVersion from 'shared/ReactVersion';
export { ReactVersion as version };
export function renderToReadableStream() {
  return require('./src/server/react-dom-server.edge').renderToReadableStream.apply(this, arguments);
}
export function renderToString() {
  return require('./src/server/ReactDOMLegacyServerBrowser').renderToString.apply(this, arguments);
}
export function renderToStaticMarkup() {
  return require('./src/server/ReactDOMLegacyServerBrowser').renderToStaticMarkup.apply(this, arguments);
}
export function resume() {
  return require('./src/server/react-dom-server.edge').resume.apply(this, arguments);
}