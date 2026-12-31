//! Standard Canvas 2D API backed by the `blitz_canvas_*` C ABI.
//!
//! Works with `document.createElement("canvas").getContext("2d")` and draws
//! directly into the Blitz DOM through the same kurbo/peniko/Vello stack.

/// <reference path="./blitz.d.ts" />

export class Path2D {
  readonly handle: number;
  constructor(path?: string | Path2D) {
    if (typeof path === "string") {
      this.handle = blitzCanvasPathCreate(path);
    } else {
      this.handle = blitzCanvasPathCreate("");
      if (path instanceof Path2D) {
        blitzCanvasPathAddPath(this.handle, path.handle, 1, 0, 0, 1, 0, 0);
      }
    }
  }
  addPath(path: Path2D, transform?: DOMMatrix): void {
    if (transform !== undefined) {
      blitzCanvasPathAddPath(
        this.handle, path.handle,
        transform.a, transform.b, transform.c, transform.d, transform.e, transform.f,
      );
    } else {
      blitzCanvasPathAddPath(this.handle, path.handle, 1, 0, 0, 1, 0, 0);
    }
  }
  closePath(): void { blitzCanvasPathClose(this.handle); }
  moveTo(x: number, y: number): void { blitzCanvasPathMoveTo(this.handle, x, y); }
  lineTo(x: number, y: number): void { blitzCanvasPathLineTo(this.handle, x, y); }
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void {
    blitzCanvasPathBezierCurveTo(this.handle, cp1x, cp1y, cp2x, cp2y, x, y);
  }
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    blitzCanvasPathQuadraticCurveTo(this.handle, cpx, cpy, x, y);
  }
  arc(x: number, y: number, r: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void {
    blitzCanvasPathArc(this.handle, x, y, r, startAngle, endAngle, counterclockwise === true);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void {
    blitzCanvasPathArcTo(this.handle, x1, y1, x2, y2, r);
  }
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void {
    blitzCanvasPathEllipse(this.handle, x, y, rx, ry, rotation, startAngle, endAngle, counterclockwise === true);
  }
  rect(x: number, y: number, w: number, h: number): void { blitzCanvasPathRect(this.handle, x, y, w, h); }
  roundRect(x: number, y: number, w: number, h: number, radii?: number | number[]): void {
    let list: number[] = [];
    if (typeof radii === "number") list = [radii];
    else if (radii !== undefined) list = radii;
    blitzCanvasPathRoundRect(this.handle, x, y, w, h, encodeFloats(list));
  }
}

export class CanvasGradient {
  readonly handle: number;
  constructor(handle: number) { this.handle = handle; }
  addColorStop(offset: number, color: string): void {
    const [r, g, b, a] = parseColor(color);
    blitzCanvasGradientAddColorStop(this.handle, offset, r, g, b, a);
  }
}

export class CanvasPattern {
  readonly handle: number;
  constructor(handle: number) { this.handle = handle; }
  setTransform(transform?: DOMMatrix): void {
    if (transform === undefined) {
      blitzCanvasPatternSetTransform(this.handle, 1, 0, 0, 1, 0, 0);
    } else {
      blitzCanvasPatternSetTransform(
        this.handle, transform.a, transform.b, transform.c, transform.d, transform.e, transform.f,
      );
    }
  }
}

export class DOMMatrix {
  a: number = 1;
  b: number = 0;
  c: number = 0;
  d: number = 1;
  e: number = 0;
  f: number = 0;
  constructor(init?: number[] | DOMMatrix) {
    if (init instanceof DOMMatrix) {
      this.a = init.a; this.b = init.b; this.c = init.c;
      this.d = init.d; this.e = init.e; this.f = init.f;
    } else if (init !== undefined && init.length >= 6) {
      this.a = init[0]; this.b = init[1]; this.c = init[2];
      this.d = init[3]; this.e = init[4]; this.f = init[5];
    }
  }
  multiply(other: DOMMatrix): DOMMatrix {
    const r = new DOMMatrix();
    r.a = this.a * other.a + this.c * other.b;
    r.b = this.b * other.a + this.d * other.b;
    r.c = this.a * other.c + this.c * other.d;
    r.d = this.b * other.c + this.d * other.d;
    r.e = this.a * other.e + this.c * other.f + this.e;
    r.f = this.b * other.e + this.d * other.f + this.f;
    return r;
  }
  translate(tx: number, ty: number): DOMMatrix {
    return this.multiply(new DOMMatrix([1, 0, 0, 1, tx, ty]));
  }
  scale(sx: number, sy: number): DOMMatrix {
    return this.multiply(new DOMMatrix([sx, 0, 0, sy, 0, 0]));
  }
  rotate(deg: number): DOMMatrix {
    const r = (deg * Math.PI) / 180;
    const cos = Math.cos(r);
    const sin = Math.sin(r);
    return this.multiply(new DOMMatrix([cos, sin, -sin, cos, 0, 0]));
  }
  toString(): string {
    return "matrix(" + [this.a, this.b, this.c, this.d, this.e, this.f].join(", ") + ")";
  }
}

export class TextMetrics {
  width: number;
  actualBoundingBoxAscent: number;
  actualBoundingBoxDescent: number;
  fontBoundingBoxAscent: number;
  fontBoundingBoxDescent: number;
  constructor(w: number, aa: number, ad: number, fa: number, fd: number) {
    this.width = w;
    this.actualBoundingBoxAscent = aa;
    this.actualBoundingBoxDescent = ad;
    this.fontBoundingBoxAscent = fa;
    this.fontBoundingBoxDescent = fd;
  }
}

export class ImageData {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
  constructor(width: number, height: number);
  constructor(data: Uint8Array, width: number, height: number);
  constructor(a: number | Uint8Array, b: number, c?: number) {
    if (typeof a === "number") {
      this.width = a;
      this.height = b;
      this.data = new Uint8Array(a * b * 4);
    } else {
      this.data = a;
      this.width = b;
      this.height = c ?? 0;
    }
  }
}

const NAMED_COLORS: Record<string, [number, number, number, number]> = {
  transparent: [0, 0, 0, 0],
  black: [0, 0, 0, 1], white: [1, 1, 1, 1],
  red: [1, 0, 0, 1], lime: [0, 1, 0, 1], blue: [0, 0, 1, 1],
  yellow: [1, 1, 0, 1], cyan: [0, 1, 1, 1], aqua: [0, 1, 1, 1],
  magenta: [1, 0, 1, 1], fuchsia: [1, 0, 1, 1],
  gray: [0.5, 0.5, 0.5, 1], grey: [0.5, 0.5, 0.5, 1],
  silver: [0.75, 0.75, 0.75, 1], maroon: [0.5, 0, 0, 1],
  olive: [0.5, 0.5, 0, 1], green: [0, 0.5, 0, 1],
  navy: [0, 0, 0.5, 1], teal: [0, 0.5, 0.5, 1],
  purple: [0.5, 0, 0.5, 1], orange: [1, 0.647, 0, 1],
  pink: [1, 0.753, 0.796, 1], brown: [0.545, 0.271, 0.075, 1],
  gold: [1, 0.843, 0, 1], indigo: [0.294, 0, 0.51, 1],
  violet: [0.933, 0.51, 0.933, 1], coral: [1, 0.498, 0.314, 1],
  salmon: [0.98, 0.502, 0.447, 1], tomato: [1, 0.388, 0.278, 1],
  skyblue: [0.529, 0.808, 0.922, 1], steelblue: [0.275, 0.51, 0.706, 1],
};

function parseChannel(s: string): number {
  const trimmed = s.trim();
  if (trimmed.endsWith("%")) {
    return parseFloat(trimmed.substring(0, trimmed.length - 1)) / 100;
  }
  return parseFloat(trimmed) / 255;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360 / 360;
  if (s === 0) return [l, l, l];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number): number => {
    let u = t;
    if (u < 0) u += 1;
    if (u > 1) u -= 1;
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [f(hue + 1 / 3), f(hue), f(hue - 1 / 3)];
}

export function parseColor(css: string): [number, number, number, number] {
  const s = css.trim().toLowerCase();
  if (NAMED_COLORS[s] !== undefined) return NAMED_COLORS[s];
  if (s.charAt(0) === "#") {
    const hex = s.substring(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex.charAt(0) + hex.charAt(0), 16) / 255;
      const g = parseInt(hex.charAt(1) + hex.charAt(1), 16) / 255;
      const b = parseInt(hex.charAt(2) + hex.charAt(2), 16) / 255;
      const a = hex.length === 4 ? parseInt(hex.charAt(3) + hex.charAt(3), 16) / 255 : 1;
      return [r, g, b, a];
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.substring(0, 2), 16) / 255;
      const g = parseInt(hex.substring(2, 4), 16) / 255;
      const b = parseInt(hex.substring(4, 6), 16) / 255;
      const a = hex.length === 8 ? parseInt(hex.substring(6, 8), 16) / 255 : 1;
      return [r, g, b, a];
    }
  }
  if (s.startsWith("rgb(") || s.startsWith("rgba(")) {
    const parts = s.substring(s.indexOf("(") + 1, s.length - 1).split(",");
    if (parts.length >= 3) {
      const a = parts.length >= 4 ? parseFloat(parts[3].trim()) : 1;
      return [parseChannel(parts[0]), parseChannel(parts[1]), parseChannel(parts[2]), a];
    }
  }
  if (s.startsWith("hsl(") || s.startsWith("hsla(")) {
    const parts = s.substring(s.indexOf("(") + 1, s.length - 1).split(",");
    if (parts.length >= 3) {
      const h = parseFloat(parts[0].trim());
      const sat = parseFloat(parts[1].trim()) / 100;
      const lig = parseFloat(parts[2].trim()) / 100;
      const a = parts.length >= 4 ? parseFloat(parts[3].trim()) : 1;
      const [r, g, b] = hslToRgb(h, sat, lig);
      return [r, g, b, a];
    }
  }
  return [0, 0, 0, 1];
}

const COMPOSITE_MODES: Record<string, number> = {
  "source-over": 0, "copy": 1, "destination-over": 2, "multiply": 3,
  "screen": 4, "overlay": 5, "darken": 6, "lighten": 7, "color-dodge": 8,
  "color-burn": 9, "hard-light": 10, "soft-light": 11, "difference": 12,
  "exclusion": 13, "hue": 14, "saturation": 15, "color": 16, "luminosity": 17,
  "source-in": 0, "source-out": 0, "source-atop": 0,
  "destination-in": 2, "destination-out": 2, "destination-atop": 2,
  "xor": 0, "lighter": 0,
};

function encodeFloats(values: number[]): string {
  const parts: string[] = [];
  for (let i = 0; i < values.length; i++) parts.push(values[i].toString());
  return parts.join(",");
}

export type CanvasFillStyle = string | CanvasGradient | CanvasPattern;
// scriptc uses nominal class identity, so a union mixing a class and a
// structural getContext() interface cannot be lowered statically. Keep the
// standard CanvasImageSource surface open and narrow explicitly at runtime.
export type CanvasImageSource = unknown;

function sourceContext(source: CanvasImageSource): CanvasRenderingContext2D | null {
  if (source instanceof CanvasRenderingContext2D) return source;
  const obj = source as { getContext(kind: string): CanvasRenderingContext2D | null };
  if (obj === null || obj === undefined) return null;
  return obj.getContext("2d");
}

export class CanvasRenderingContext2D {
  readonly canvas: unknown;
  readonly handle: number;
  private fillStyleValue: CanvasFillStyle = "#000000";
  private strokeStyleValue: CanvasFillStyle = "#000000";
  private lineCapValue: string = "butt";
  private lineJoinValue: string = "miter";
  private dash: number[] = [];
  private dashOffsetValue: number = 0;
  private alpha: number = 1;
  private composite: string = "source-over";
  private fontValue: string = "10px sans-serif";
  private alignValue: string = "start";
  private baselineValue: string = "alphabetic";
  private shadowBlurValue: number = 0;
  private shadowColorValue: string = "rgba(0,0,0,0)";
  private shadowOffsetXValue: number = 0;
  private shadowOffsetYValue: number = 0;
  private smoothing: boolean = true;
  private smoothingQuality: string = "low";
  private directionValue: string = "inherit";
  private filterValue: string = "none";
  private letterSpacingValue: string = "0px";
  private wordSpacingValue: string = "0px";
  private fontKerningValue: string = "auto";
  private fontStretchValue: string = "normal";
  private fontVariantCapsValue: string = "normal";
  private textRenderingValue: string = "auto";

  constructor(handle: number, canvas: unknown) {
    this.handle = handle;
    this.canvas = canvas;
  }

  get fillStyle(): CanvasFillStyle { return this.fillStyleValue; }
  set fillStyle(v: CanvasFillStyle) {
    this.fillStyleValue = v;
    if (v instanceof CanvasGradient) blitzCanvasSetFillGradient(this.handle, v.handle);
    else if (v instanceof CanvasPattern) blitzCanvasSetFillPattern(this.handle, v.handle);
    else {
      const [r, g, b, a] = parseColor(v);
      blitzCanvasSetFillColor(this.handle, r, g, b, a);
    }
  }

  get strokeStyle(): CanvasFillStyle { return this.strokeStyleValue; }
  set strokeStyle(v: CanvasFillStyle) {
    this.strokeStyleValue = v;
    if (v instanceof CanvasGradient) blitzCanvasSetStrokeGradient(this.handle, v.handle);
    else if (v instanceof CanvasPattern) blitzCanvasSetStrokePattern(this.handle, v.handle);
    else {
      const [r, g, b, a] = parseColor(v);
      blitzCanvasSetStrokeColor(this.handle, r, g, b, a);
    }
  }

  get lineWidth(): number { return this.widthValue; }
  set lineWidth(v: number) { this.widthValue = v; blitzCanvasSetLineWidth(this.handle, v); }
  private widthValue: number = 1;

  get lineCap(): string { return this.lineCapValue; }
  set lineCap(v: string) {
    this.lineCapValue = v;
    blitzCanvasSetLineCap(this.handle, v === "round" ? 1 : (v === "square" ? 2 : 0));
  }

  get lineJoin(): string { return this.lineJoinValue; }
  set lineJoin(v: string) {
    this.lineJoinValue = v;
    blitzCanvasSetLineJoin(this.handle, v === "round" ? 1 : (v === "bevel" ? 2 : 0));
  }

  get miterLimit(): number { return this.miterValue; }
  set miterLimit(v: number) { this.miterValue = v; blitzCanvasSetMiterLimit(this.handle, v); }
  private miterValue: number = 10;

  get lineDashOffset(): number { return this.dashOffsetValue; }
  set lineDashOffset(v: number) { this.dashOffsetValue = v; blitzCanvasSetLineDashOffset(this.handle, v); }

  get globalAlpha(): number { return this.alpha; }
  set globalAlpha(v: number) { this.alpha = v; blitzCanvasSetGlobalAlpha(this.handle, v); }

  get globalCompositeOperation(): string { return this.composite; }
  set globalCompositeOperation(v: string) {
    this.composite = v;
    blitzCanvasSetCompositeOp(this.handle, COMPOSITE_MODES[v] ?? 0);
  }

  get font(): string { return this.fontValue; }
  set font(v: string) { this.fontValue = v; blitzCanvasSetFont(this.handle, v); }

  get textAlign(): string { return this.alignValue; }
  set textAlign(v: string) {
    this.alignValue = v;
    this.applyTextAlign();
  }
  private applyTextAlign(): void {
    const rtl = this.directionValue === "rtl";
    let code = 0;
    if (this.alignValue === "start") code = rtl ? 4 : 3;
    else if (this.alignValue === "end") code = rtl ? 3 : 4;
    else if (this.alignValue === "center") code = 2;
    else if (this.alignValue === "left") code = 3;
    else if (this.alignValue === "right") code = 4;
    blitzCanvasSetTextAlign(this.handle, code);
  }

  get textBaseline(): string { return this.baselineValue; }
  set textBaseline(v: string) {
    this.baselineValue = v;
    const code = v === "top" ? 1 : (v === "middle" ? 2 : (v === "bottom" ? 3
      : (v === "hanging" ? 4 : (v === "ideographic" ? 5 : 0))));
    blitzCanvasSetTextBaseline(this.handle, code);
  }

  get shadowBlur(): number { return this.shadowBlurValue; }
  set shadowBlur(v: number) { this.shadowBlurValue = v; blitzCanvasSetShadowBlur(this.handle, v); }
  get shadowColor(): string { return this.shadowColorValue; }
  set shadowColor(v: string) {
    this.shadowColorValue = v;
    const [r, g, b, a] = parseColor(v);
    blitzCanvasSetShadowColor(this.handle, r, g, b, a);
  }
  get shadowOffsetX(): number { return this.shadowOffsetXValue; }
  set shadowOffsetX(v: number) { this.shadowOffsetXValue = v; blitzCanvasSetShadowOffsetX(this.handle, v); }
  get shadowOffsetY(): number { return this.shadowOffsetYValue; }
  set shadowOffsetY(v: number) { this.shadowOffsetYValue = v; blitzCanvasSetShadowOffsetY(this.handle, v); }

  get imageSmoothingEnabled(): boolean { return this.smoothing; }
  set imageSmoothingEnabled(v: boolean) { this.smoothing = v; blitzCanvasSetImageSmoothingEnabled(this.handle, v); }
  get imageSmoothingQuality(): string { return this.smoothingQuality; }
  set imageSmoothingQuality(v: string) {
    this.smoothingQuality = v;
    if (v === "high") blitzCanvasSetImageSmoothingEnabled(this.handle, true);
  }

  get direction(): string { return this.directionValue; }
  set direction(v: string) { this.directionValue = v; this.applyTextAlign(); }
  get filter(): string { return this.filterValue; }
  set filter(v: string) { this.filterValue = v; }
  get letterSpacing(): string { return this.letterSpacingValue; }
  set letterSpacing(v: string) { this.letterSpacingValue = v; }
  get wordSpacing(): string { return this.wordSpacingValue; }
  set wordSpacing(v: string) { this.wordSpacingValue = v; }
  get fontKerning(): string { return this.fontKerningValue; }
  set fontKerning(v: string) { this.fontKerningValue = v; }
  get fontStretch(): string { return this.fontStretchValue; }
  set fontStretch(v: string) { this.fontStretchValue = v; }
  get fontVariantCaps(): string { return this.fontVariantCapsValue; }
  set fontVariantCaps(v: string) { this.fontVariantCapsValue = v; }
  get textRendering(): string { return this.textRenderingValue; }
  set textRendering(v: string) { this.textRenderingValue = v; }

  save(): void { blitzCanvasSave(this.handle); }
  restore(): void { blitzCanvasRestore(this.handle); }
  reset(): void {
    blitzCanvasReset(this.handle);
    this.fillStyleValue = "#000000"; this.strokeStyleValue = "#000000";
    this.widthValue = 1; this.lineCapValue = "butt"; this.lineJoinValue = "miter";
    this.miterValue = 10; this.dash = []; this.dashOffsetValue = 0;
    this.alpha = 1; this.composite = "source-over";
    this.fontValue = "10px sans-serif"; this.alignValue = "start"; this.baselineValue = "alphabetic";
    this.directionValue = "inherit"; this.filterValue = "none";
    this.letterSpacingValue = "0px"; this.wordSpacingValue = "0px";
    this.fontKerningValue = "auto"; this.fontStretchValue = "normal";
    this.fontVariantCapsValue = "normal"; this.textRenderingValue = "auto";
    this.shadowBlurValue = 0; this.shadowColorValue = "rgba(0,0,0,0)";
    this.shadowOffsetXValue = 0; this.shadowOffsetYValue = 0;
    this.smoothing = true; this.smoothingQuality = "low";
    this.applyTextAlign();
  }

  beginPath(): void { blitzCanvasBeginPath(this.handle); }
  closePath(): void { blitzCanvasClosePath(this.handle); }
  moveTo(x: number, y: number): void { blitzCanvasMoveTo(this.handle, x, y); }
  lineTo(x: number, y: number): void { blitzCanvasLineTo(this.handle, x, y); }
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number): void {
    blitzCanvasBezierCurveTo(this.handle, cp1x, cp1y, cp2x, cp2y, x, y);
  }
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): void {
    blitzCanvasQuadraticCurveTo(this.handle, cpx, cpy, x, y);
  }
  arc(x: number, y: number, r: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void {
    blitzCanvasArc(this.handle, x, y, r, startAngle, endAngle, counterclockwise === true);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, r: number): void {
    blitzCanvasArcTo(this.handle, x1, y1, x2, y2, r);
  }
  ellipse(x: number, y: number, rx: number, ry: number, rotation: number, startAngle: number, endAngle: number, counterclockwise?: boolean): void {
    blitzCanvasEllipse(this.handle, x, y, rx, ry, rotation, startAngle, endAngle, counterclockwise === true);
  }
  rect(x: number, y: number, w: number, h: number): void { blitzCanvasRect(this.handle, x, y, w, h); }
  roundRect(x: number, y: number, w: number, h: number, radii?: number | number[]): void {
    let list: number[] = [];
    if (typeof radii === "number") list = [radii];
    else if (radii !== undefined) list = radii;
    blitzCanvasRoundRect(this.handle, x, y, w, h, encodeFloats(list));
  }
  fill(pathOrRule?: Path2D | string, rule?: string): void {
    if (pathOrRule instanceof Path2D) {
      blitzCanvasFillPath(this.handle, pathOrRule.handle, rule === "evenodd" ? 1 : 0);
    } else {
      blitzCanvasFill(this.handle, pathOrRule === "evenodd" ? 1 : 0);
    }
  }
  stroke(path?: Path2D): void {
    if (path instanceof Path2D) blitzCanvasStrokePath(this.handle, path.handle);
    else blitzCanvasStroke(this.handle);
  }
  clip(pathOrRule?: Path2D | string, rule?: string): void {
    if (pathOrRule instanceof Path2D) {
      blitzCanvasClipPath(this.handle, pathOrRule.handle, rule === "evenodd" ? 1 : 0);
    } else {
      blitzCanvasClip(this.handle, pathOrRule === "evenodd" ? 1 : 0);
    }
  }
  isPointInPath(path: Path2D | number, x: number | string, y?: number | string, rule?: string): boolean {
    if (path instanceof Path2D) {
      return blitzCanvasIsPointInPath2D(this.handle, path.handle, x as number, (y as number) ?? 0, rule === "evenodd" ? 1 : 0);
    }
    return blitzCanvasIsPointInPath(this.handle, path as number, x as number, y === "evenodd" ? 1 : 0);
  }
  isPointInStroke(path: Path2D | number, x: number, y?: number): boolean {
    if (path instanceof Path2D) {
      return blitzCanvasIsPointInStroke2D(this.handle, path.handle, x, y ?? 0);
    }
    return blitzCanvasIsPointInStroke(this.handle, path, x);
  }

  clearRect(x: number, y: number, w: number, h: number): void { blitzCanvasClearRect(this.handle, x, y, w, h); }
  fillRect(x: number, y: number, w: number, h: number): void { blitzCanvasFillRect(this.handle, x, y, w, h); }
  strokeRect(x: number, y: number, w: number, h: number): void { blitzCanvasStrokeRect(this.handle, x, y, w, h); }

  fillText(text: string, x: number, y: number, maxWidth?: number): void {
    blitzCanvasFillText(this.handle, text, x, y, maxWidth ?? -1);
  }
  strokeText(text: string, x: number, y: number, maxWidth?: number): void {
    blitzCanvasStrokeText(this.handle, text, x, y, maxWidth ?? -1);
  }
  measureText(text: string): TextMetrics {
    const buf = new Uint8Array(20);
    blitzCanvasMeasureText(this.handle, text, buf);
    const f = new Float32Array(buf.buffer);
    return new TextMetrics(f[0], f[1], f[2], f[3], f[4]);
  }

  translate(x: number, y: number): void { blitzCanvasTranslate(this.handle, x, y); }
  rotate(angle: number): void { blitzCanvasRotate(this.handle, angle); }
  scale(x: number, y: number): void { blitzCanvasScale(this.handle, x, y); }
  transform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    blitzCanvasTransform(this.handle, a, b, c, d, e, f);
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    blitzCanvasSetTransform(this.handle, a, b, c, d, e, f);
  }
  resetTransform(): void { blitzCanvasResetTransform(this.handle); }
  getTransform(): DOMMatrix {
    const buf = new Uint8Array(48);
    blitzCanvasGetTransform(this.handle, buf);
    const f = new Float64Array(buf.buffer);
    return new DOMMatrix([f[0], f[1], f[2], f[3], f[4], f[5]]);
  }

  setLineDash(segments: number[]): void { this.dash = segments; blitzCanvasSetLineDash(this.handle, encodeFloats(segments)); }
  getLineDash(): number[] { return this.dash; }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    return new CanvasGradient(blitzCanvasCreateLinearGradient(x0, y0, x1, y1));
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): CanvasGradient {
    return new CanvasGradient(blitzCanvasCreateRadialGradient(x0, y0, r0, x1, y1, r1));
  }
  createConicGradient(startAngle: number, x: number, y: number): CanvasGradient {
    return new CanvasGradient(blitzCanvasCreateConicGradient(x, y, startAngle, startAngle + Math.PI * 2));
  }
  createPattern(image: CanvasImageSource, repetition: string = "repeat"): CanvasPattern {
    const src = sourceContext(image);
    if (src === null) return new CanvasPattern(0);
    return new CanvasPattern(blitzCanvasPatternCreate(src.handle, repetition));
  }

  createImageData(width: number, height: number): ImageData {
    return new ImageData(width, height);
  }
  getImageData(x: number, y: number, w: number, h: number): ImageData {
    const data = new Uint8Array(w * h * 4);
    blitzCanvasGetImageData(this.handle, x, y, w, h, data);
    return new ImageData(data, w, h);
  }
  putImageData(imageData: ImageData, dx: number, dy: number, dirtyX?: number, dirtyY?: number, dirtyWidth?: number, dirtyHeight?: number): void {
    const sx = dirtyX ?? 0;
    const sy = dirtyY ?? 0;
    const sw = dirtyWidth ?? imageData.width;
    const sh = dirtyHeight ?? imageData.height;
    if (sw <= 0 || sh <= 0) return;
    const rect = new Uint8Array(sw * sh * 4);
    for (let row = 0; row < sh; row++) {
      const src = ((sy + row) * imageData.width + sx) * 4;
      rect.set(imageData.data.subarray(src, src + sw * 4), row * sw * 4);
    }
    blitzCanvasPutImageData(this.handle, rect, dx, dy, sw, sh);
  }

  drawImage(source: CanvasImageSource, a: number, b: number, c?: number, d?: number, e?: number, f?: number, g?: number, h?: number): void {
    const src = sourceContext(source);
    if (src === null) return;
    let sx = 0, sy = 0, sw = blitzCanvasGetWidth(src.handle), sh = blitzCanvasGetHeight(src.handle);
    let dx = a, dy = b, dw = sw, dh = sh;
    if (c !== undefined && d !== undefined && e === undefined) {
      dw = c; dh = d;
    } else if (c !== undefined && d !== undefined && e !== undefined && f !== undefined && g !== undefined && h !== undefined) {
      sx = a; sy = b; sw = c; sh = d; dx = e; dy = f; dw = g; dh = h;
    }
    blitzCanvasDrawImage(this.handle, src.handle, sx, sy, sw, sh, dx, dy, dw, dh);
  }

  flush(): void { blitzCanvasFlush(this.handle); }
}
