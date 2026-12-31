import { CrossOriginString } from 'react-dom-bindings/src/shared/crossOriginStrings';
export type PrefetchDNSOptions = {};
export type PreconnectOptions = {
  crossOrigin?: string;
};
export type PreloadOptions = {
  as: string;
  crossOrigin?: string;
  integrity?: string;
  type?: string;
  media?: string;
  nonce?: string;
  fetchPriority?: FetchPriorityEnum;
  imageSrcSet?: string;
  imageSizes?: string;
  referrerPolicy?: string;
};
export type PreloadModuleOptions = {
  as?: string;
  crossOrigin?: string;
  integrity?: string;
  nonce?: string;
  fetchPriority?: FetchPriorityEnum;
};
export type PreinitOptions = {
  as: string;
  precedence?: string;
  crossOrigin?: string;
  integrity?: string;
  nonce?: string;
  fetchPriority?: FetchPriorityEnum;
};
export type PreinitModuleOptions = {
  as?: string;
  crossOrigin?: string;
  integrity?: string;
  nonce?: string;
  fetchPriority?: FetchPriorityEnum;
};
export type CrossOriginEnum = "" | "use-credentials" | CrossOriginString;
export type FetchPriorityEnum = "high" | "low" | "auto";
export type PreloadImplOptions = {
  crossOrigin?: CrossOriginEnum | null | undefined;
  integrity?: string | null | undefined;
  nonce?: string | null | undefined;
  type?: string | null | undefined;
  fetchPriority?: string | null | undefined;
  referrerPolicy?: string | null | undefined;
  imageSrcSet?: string | null | undefined;
  imageSizes?: string | null | undefined;
  media?: string | null | undefined;
};
export type PreloadModuleImplOptions = {
  as?: string | null | undefined;
  crossOrigin?: CrossOriginEnum | null | undefined;
  integrity?: string | null | undefined;
  nonce?: string | null | undefined;
  fetchPriority?: string | null | undefined;
};
export type PreinitStyleOptions = {
  crossOrigin?: CrossOriginEnum | null | undefined;
  integrity?: string | null | undefined;
  fetchPriority?: string | null | undefined;
};
export type PreinitScriptOptions = {
  crossOrigin?: CrossOriginEnum | null | undefined;
  integrity?: string | null | undefined;
  fetchPriority?: string | null | undefined;
  nonce?: string | null | undefined;
};
export type PreinitModuleScriptOptions = {
  crossOrigin?: CrossOriginEnum | null | undefined;
  integrity?: string | null | undefined;
  nonce?: string | null | undefined;
  fetchPriority?: string | null | undefined;
};
export type HostDispatcher = {
  f: () => boolean | void;
  r: (form: HTMLFormElement) => void;
  D: (href: string) => void;
  C: (href: string, crossOrigin?: CrossOriginEnum | null | undefined) => void;
  L: (href: string, as: string, options?: Required<PreloadImplOptions> | null | undefined) => void;
  m: (href: string, options?: Required<PreloadModuleImplOptions> | null | undefined) => void;
  S: (href: string, precedence: string | null | undefined, options?: Required<PreinitStyleOptions> | null | undefined) => void;
  X: (src: string, options?: Required<PreinitScriptOptions> | null | undefined) => void;
  M: (src: string, options?: Required<PreinitModuleScriptOptions> | null | undefined) => void;
};
export type ImportMap = {
  imports?: {
    [specifier: string]: string;
  };
  scopes?: {
    [scope: string]: {
      [specifier: string]: string;
    };
  };
};