import { TEXT_NODE } from '../client/HTMLNodeType';
function getEventTarget(nativeEvent) {
  let target = nativeEvent.target || window;
  if (target.correspondingUseElement) {
    target = target.correspondingUseElement;
  }
  return target.nodeType === TEXT_NODE ? target.parentNode : target;
}
export default getEventTarget;