/// <reference path="./jsx.d.ts" />
/**
 * TSX counter end-to-end check against @blitzts/react + @blitzts/react-dom + @blitzts/dom.
 *
 * Setup:
 *   npm install
 *   # ffi.json declares the ABI from @blitzts/dom plus the local C ABI static library
 *   # (adjust "libraries" to your own libblitz_capi.a path)
 * Build & run:
 *   scriptc build counter.tsx --ffi ffi.json -o counter && ./counter
 *
 * The host adapter sets React's event priority inside each DOM event listener,
 * so onClick handlers use normal (async) React scheduling without flushSync.
 * Timers here stand in for the host event loop's ticks, which drain microtasks
 * between clicks.
 */
import { createElement, useState } from "@blitzts/react";
import { createRoot, flushSync } from "@blitzts/react-dom";
import { document } from "@blitzts/dom";

function Counter(): unknown {
  const [count, setCount] = useState<number>(0);
  return (
    <div id="app" style={{ padding: "24px" }}>
      <h1>Counter</h1>
      <p id="value">Count: {String(count)}</p>
      <div>
        <button id="inc" onClick={() => setCount(count + 1)}>Increment</button>
        <button id="dec" onClick={() => setCount(count - 1)}>Decrement</button>
        <button id="reset" onClick={() => setCount(0)}>Reset</button>
      </div>
    </div>
  );
}

function textOf(id: string): string {
  const el = document.getElementById(id);
  return el === null ? "<missing>" : el.textContent;
}

function pixelCount(): number {
  document.resolve(0);
  const pixels = new Uint8Array(640 * 400 * 4);
  const rendered = document.render(pixels);
  let n = 0;
  for (let i = 3; i < rendered; i += 4) if (pixels[i] !== 0) n++;
  return n;
}

const body = document.body;
if (body !== null) {
  const root = createRoot(body);
  flushSync(() => root.render(<Counter />));
  document.setViewport(640, 400, 1.0);
  console.log("initial:", textOf("value"), "pixels:", pixelCount());

  const inc = document.getElementById("inc");
  const dec = document.getElementById("dec");
  const reset = document.getElementById("reset");
  if (inc === null || dec === null || reset === null) throw new Error("missing buttons");

  setTimeout(() => { inc.click(); }, 0);
  setTimeout(() => {
    console.log("after inc:", textOf("value"), "pixels:", pixelCount());
    inc.click();
  }, 5);
  setTimeout(() => {
    console.log("after inc x2:", textOf("value"), "pixels:", pixelCount());
    dec.click();
  }, 10);
  setTimeout(() => {
    console.log("after dec:", textOf("value"), "pixels:", pixelCount());
    reset.click();
  }, 15);
  setTimeout(() => {
    console.log("after reset:", textOf("value"), "pixels:", pixelCount());
    document.savePng("counter.png");
  }, 20);
}
