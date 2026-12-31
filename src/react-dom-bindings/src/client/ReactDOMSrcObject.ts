export function setSrcObject(domElement: Element, tag: string, value: unknown) {
  const url = URL.createObjectURL(value as unknown);
  const loadEvent = tag === 'img' ? 'load' : 'loadstart';
  const cleanUp = () => {
    URL.revokeObjectURL(url);
    domElement.removeEventListener(loadEvent, cleanUp);
    domElement.removeEventListener('error', cleanUp);
  };
  domElement.addEventListener(loadEvent, cleanUp);
  domElement.addEventListener('error', cleanUp);
  domElement.setAttribute('src', url);
}