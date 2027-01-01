/**
 * Thin shim: the staticize codemod now lives in @blitzts/port
 * (blitzts-projects/port). Kept so existing imports/tests keep working.
 */
export {
  transformSource,
  DEFAULT_GLOBAL_IMPORTS,
  DIAGNOSTIC_CODES,
} from "@blitzts/port/transform";
