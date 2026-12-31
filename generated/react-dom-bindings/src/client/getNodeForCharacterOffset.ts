import { TEXT_NODE } from './HTMLNodeType';
function getLeafNode(node: Node | Element | null | undefined) {
  while (node && node.firstChild) {
    node = node.firstChild;
  }
  return node;
}
function getSiblingNode(node: Node | Element | null | undefined) {
  while (node) {
    if (node.nextSibling) {
      return node.nextSibling;
    }
    node = node.parentNode;
  }
}
function getNodeForCharacterOffset(root: Element, offset: number): unknown | null | undefined {
  let node = getLeafNode(root);
  let nodeStart = 0;
  let nodeEnd = 0;
  while (node) {
    if (node.nodeType === TEXT_NODE) {
      nodeEnd = nodeStart + node.textContent.length;
      if (nodeStart <= offset && nodeEnd >= offset) {
        return {
          node: node,
          offset: offset - nodeStart
        };
      }
      nodeStart = nodeEnd;
    }
    node = getLeafNode(getSiblingNode(node));
  }
}
export default getNodeForCharacterOffset;