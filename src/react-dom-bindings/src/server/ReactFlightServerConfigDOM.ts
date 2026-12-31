import { CrossOriginEnum, PreloadImplOptions, PreloadModuleImplOptions, PreinitStyleOptions, PreinitScriptOptions, PreinitModuleScriptOptions } from 'react-dom/src/shared/ReactDOMTypes';
import { preload, preloadModule } from './ReactDOMFlightServerHostDispatcher';
import { getCrossOriginString } from '../shared/crossOriginStrings';
type UnspecifiedPrecedence = 0;
type TypeMap = {
  'D': string;
  'C': string | [string, CrossOriginEnum];
  'L': [string, string] | [string, string, PreloadImplOptions];
  'm': string | [string, PreloadModuleImplOptions];
  'S': string | [string, string] | [string, string | UnspecifiedPrecedence, PreinitStyleOptions];
  'X': string | [string, PreinitScriptOptions];
  'M': string | [string, PreinitModuleScriptOptions];
};
export type HintCode = keyof TypeMap;
export type HintModel<T extends HintCode> = unknown;
export type Hints = Set<string>;
export function createHints(): Hints {
  return new Set();
}
const NO_SCOPE = 0b000000;
const NOSCRIPT_SCOPE = 0b000001;
const PICTURE_SCOPE = 0b000010;
export type FormatContext = number;
export function createRootFormatContext(): FormatContext {
  return NO_SCOPE;
}
function processImg(props: unknown, formatContext: FormatContext): void {
  const pictureOrNoScriptTagInScope = formatContext & (PICTURE_SCOPE | NOSCRIPT_SCOPE);
  const {
    src,
    srcSet
  } = props;
  if (props.loading !== 'lazy' && (src || srcSet) && (typeof src === 'string' || src == null) && (typeof srcSet === 'string' || srcSet == null) && props.fetchPriority !== 'low' && !pictureOrNoScriptTagInScope && !(typeof src === 'string' && src[4] === ':' && (src[0] === 'd' || src[0] === 'D') && (src[1] === 'a' || src[1] === 'A') && (src[2] === 't' || src[2] === 'T') && (src[3] === 'a' || src[3] === 'A')) && !(typeof srcSet === 'string' && srcSet[4] === ':' && (srcSet[0] === 'd' || srcSet[0] === 'D') && (srcSet[1] === 'a' || srcSet[1] === 'A') && (srcSet[2] === 't' || srcSet[2] === 'T') && (srcSet[3] === 'a' || srcSet[3] === 'A'))) {
    const sizes = typeof props.sizes === 'string' ? props.sizes : undefined;
    const crossOrigin = getCrossOriginString(props.crossOrigin);
    preload(src || '', 'image', {
      imageSrcSet: srcSet,
      imageSizes: sizes,
      crossOrigin: crossOrigin,
      integrity: props.integrity,
      type: props.type,
      fetchPriority: props.fetchPriority,
      referrerPolicy: props.referrerPolicy
    });
  }
}
function processLink(props: unknown, formatContext: FormatContext): void {
  const noscriptTagInScope = formatContext & NOSCRIPT_SCOPE;
  const rel = props.rel;
  const href = props.href;
  if (noscriptTagInScope || props.itemProp != null || typeof rel !== 'string' || typeof href !== 'string' || href === '') {
    return;
  }
  switch (rel) {
    case 'preload':
      {
        preload(href, props.as, {
          crossOrigin: props.crossOrigin,
          integrity: props.integrity,
          nonce: props.nonce,
          type: props.type,
          fetchPriority: props.fetchPriority,
          referrerPolicy: props.referrerPolicy,
          imageSrcSet: props.imageSrcSet,
          imageSizes: props.imageSizes,
          media: props.media
        });
        return;
      }
    case 'modulepreload':
      {
        preloadModule(href, {
          as: props.as,
          crossOrigin: props.crossOrigin,
          integrity: props.integrity,
          nonce: props.nonce
        });
        return;
      }
    case 'stylesheet':
      {
        preload(href, 'style', {
          crossOrigin: props.crossOrigin,
          integrity: props.integrity,
          nonce: props.nonce,
          type: props.type,
          fetchPriority: props.fetchPriority,
          referrerPolicy: props.referrerPolicy,
          media: props.media
        });
        return;
      }
  }
}
export function getChildFormatContext(parentContext: FormatContext, type: string, props: unknown): FormatContext {
  switch (type) {
    case 'img':
      processImg(props, parentContext);
      return parentContext;
    case 'link':
      processLink(props, parentContext);
      return parentContext;
    case 'picture':
      return parentContext | PICTURE_SCOPE;
    case 'noscript':
      return parentContext | NOSCRIPT_SCOPE;
    default:
      return parentContext;
  }
}