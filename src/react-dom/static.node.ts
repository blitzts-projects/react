import ReactVersion from 'shared/ReactVersion';
export { ReactVersion as version };
export function prerenderToNodeStream() {
  return require('./src/server/react-dom-server.node').prerenderToNodeStream.apply(this, arguments);
}
export function prerender() {
  return require('./src/server/react-dom-server.node').prerender.apply(this, arguments);
}
export function resumeAndPrerenderToNodeStream() {
  return require('./src/server/react-dom-server.node').resumeAndPrerenderToNodeStream.apply(this, arguments);
}
export function resumeAndPrerender() {
  return require('./src/server/react-dom-server.node').resumeAndPrerender.apply(this, arguments);
}