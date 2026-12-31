const badVendoredStyleNamePattern = /^(?:webkit|moz|o)[A-Z]/;
const msPattern = /^-ms-/;
const hyphenPattern = /-(.)/g;
const badStyleValueWithSemicolonPattern = /;\s*$/;
const warnedStyleNames = {};
const warnedStyleValues = {};
let warnedForNaNValue = false;
let warnedForInfinityValue = false;
function camelize(string) {
  return string.replace(hyphenPattern, function (_, character) {
    return character.toUpperCase();
  });
}
function warnHyphenatedStyleName(name) {}
function warnBadVendoredStyleName(name) {}
function warnStyleValueWithSemicolon(name, value) {}
function warnStyleValueIsNaN(name, value) {}
function warnStyleValueIsInfinity(name, value) {}
function warnValidStyle(name, value) {}
export default warnValidStyle;