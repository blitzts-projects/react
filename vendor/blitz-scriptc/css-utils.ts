/// <reference path="./blitz.d.ts" />
//! Web `CSS` utility namespace.

/** CSSOM `CSS.escape()` — escape a string for use in a CSS identifier. */
export class CSSUtils {
  escape(value: string): string {
    let out = "";
    for (let i = 0; i < value.length; i++) {
      const code = value.charCodeAt(i);
      if (code === 0) {
        out += "�";
        continue;
      }
      if (code >= 0x80) {
        out += value.charAt(i);
        continue;
      }
      const ch = value.charAt(i);
      const isDigit = code >= 48 && code <= 57;
      const isAlpha = (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
      const safe = isAlpha || isDigit || code === 45 || code === 95 || (i > 0 && code >= 0xa0);
      if (safe && !(i === 0 && isDigit) && !(i === 1 && isDigit && value.charAt(0) === "-")) {
        out += ch;
      } else {
        out += "\\" + code.toString(16);
        if (i + 1 < value.length) {
          const next = value.charCodeAt(i + 1);
          const isHex = (next >= 48 && next <= 57) || (next >= 65 && next <= 70) || (next >= 97 && next <= 102);
          if (isHex) out += " ";
        }
      }
    }
    return out;
  }

  /** Encode arbitrary bytes as `data:...;base64,...` (used by FileReader.readAsDataURL). */
  dataUrl(bytes: Uint8Array, mimeType: string): string {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let out = "data:" + (mimeType === "" ? "application/octet-stream" : mimeType) + ";base64,";
    let i = 0;
    while (i + 3 <= bytes.length) {
      const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      out += alphabet.charAt((n >> 18) & 63) + alphabet.charAt((n >> 12) & 63)
        + alphabet.charAt((n >> 6) & 63) + alphabet.charAt(n & 63);
      i += 3;
    }
    const rest = bytes.length - i;
    if (rest === 1) {
      const n = bytes[i] << 16;
      out += alphabet.charAt((n >> 18) & 63) + alphabet.charAt((n >> 12) & 63) + "==";
    } else if (rest === 2) {
      const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
      out += alphabet.charAt((n >> 18) & 63) + alphabet.charAt((n >> 12) & 63)
        + alphabet.charAt((n >> 6) & 63) + "=";
    }
    return out;
  }
}

export const CSS = new CSSUtils();
