import { disableCommentsAsDOMContainers } from 'shared/ReactFeatureFlags';
import { ELEMENT_NODE, COMMENT_NODE, DOCUMENT_NODE, DOCUMENT_FRAGMENT_NODE } from './HTMLNodeType';
export function isValidContainer(node: unknown): boolean {
  return !!(node && (node.nodeType === ELEMENT_NODE || node.nodeType === DOCUMENT_NODE || node.nodeType === DOCUMENT_FRAGMENT_NODE || !disableCommentsAsDOMContainers && node.nodeType === COMMENT_NODE && (node as unknown).nodeValue === ' react-mount-point-unstable '));
}