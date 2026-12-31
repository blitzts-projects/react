import ReactVersion from 'shared/ReactVersion';
export { ReactVersion as version };
export function renderToString() {
  return require('./src/server/ReactDOMLegacyServerBrowser').renderToString.apply(this, arguments);
}
export function renderToStaticMarkup() {
  return require('./src/server/ReactDOMLegacyServerBrowser').renderToStaticMarkup.apply(this, arguments);
}
export function renderToReadableStream() {
  return require('./src/server/react-dom-server.browser').renderToReadableStream.apply(this, arguments);
}
export function resume() {
  return require('./src/server/react-dom-server.browser').resume.apply(this, arguments);
}