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
 * Note: scriptc drains microtasks/timers only when the program exits, so state
 * updates triggered from a synthetic click are committed synchronously with
 * flushSync here. Host event loops that drain microtasks per tick can rely on
 * React's normal async scheduling.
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
  if (inc === null) throw new Error("missing #inc");
  flushSync(() => inc.click());
  console.log("after inc:", textOf("value"), "pixels:", pixelCount());

  flushSync(() => inc.click());
  console.log("after inc x2:", textOf("value"), "pixels:", pixelCount());

  const dec = document.getElementById("dec");
  if (dec === null) throw new Error("missing #dec");
  flushSync(() => dec.click());
  console.log("after dec:", textOf("value"), "pixels:", pixelCount());

  const reset = document.getElementById("reset");
  if (reset === null) throw new Error("missing #reset");
  flushSync(() => reset.click());
  console.log("after reset:", textOf("value"), "pixels:", pixelCount());

  document.savePng("counter.png");
}
