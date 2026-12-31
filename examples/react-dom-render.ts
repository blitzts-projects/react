/**
 * End-to-end verification: render React 19 components through @blitzts/react-dom
 * onto the Blitz C ABI DOM (@blitzts/dom), then rasterize to RGBA pixels.
 *
 * Build:
 *   scriptc build examples/react-dom-render.ts --ffi ffi.json -o app
 * Expected output:
 *   h1 node: H1 child: #text text: Hello @blitzts/react-dom
 *   react non-transparent pixels: 4771
 */
import { createElement } from "@blitzts/react";
import { createRoot, flushSync } from "@blitzts/react-dom";
import { document } from "@blitzts/dom";

function App() {
  return createElement(
    "div",
    { style: { padding: "24px" } },
    createElement("h1", {}, "Hello @blitzts/react-dom"),
  );
}

const body = document.body;
if (body !== null) {
  const root = createRoot(body);
  flushSync(() => root.render(createElement(App)));
  const first = body.firstChild;
  if (first !== null) {
    const h1 = first.firstChild;
    if (h1 !== null) {
      const t = h1.firstChild;
      console.log("h1 node:", h1.nodeName, "child:", t === null ? "null" : t.nodeName, "text:", t === null ? "" : t.textContent);
    }
  }
}

document.setViewport(640, 400, 1.0);
document.resolve(0);
const pixels = new Uint8Array(640 * 400 * 4);
const rendered = document.render(pixels);
let nonTransparent = 0;
for (let i = 3; i < rendered; i += 4) if (pixels[i] !== 0) nonTransparent++;
console.log("react non-transparent pixels:", nonTransparent);
