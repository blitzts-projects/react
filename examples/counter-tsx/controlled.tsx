/// <reference path="./jsx.d.ts" />
/**
 * React controlled input end-to-end check against @blitzts/react,
 * @blitzts/react-dom and @blitzts/dom.
 *
 * Build & run:
 *   scriptc build controlled.tsx --ffi ffi.json -o controlled && ./controlled
 *
 * `onChange` on text inputs maps to the DOM `input` event; the C ABI syncs
 * `setAttribute("value", ...)` into Blitz's text editor so React can enforce
 * the controlled value. Use `BlitzEvent` as the handler parameter type so
 * `e.target.value` resolves statically under scriptc.
 */
import { createElement, useState } from "@blitzts/react";
import { createRoot, flushSync } from "@blitzts/react-dom";
import { BlitzEvent, document } from "@blitzts/dom";

function App(): unknown {
  const [text, setText] = useState<string>("");
  const [echo, setEcho] = useState<string>("none");
  return (
    <div id="app">
      <input
        id="field"
        value={text}
        onChange={(e: BlitzEvent) => setText("X" + (e.target !== null ? e.target.value : ""))}
      />
      <p id="echo">{text}</p>
      <button id="submit" onClick={() => setEcho(text)}>Submit</button>
      <p id="submitted">{echo}</p>
    </div>
  );
}

function textOf(id: string): string {
  const el = document.getElementById(id);
  return el === null ? "<missing>" : el.textContent;
}

const body = document.body;
if (body !== null) {
  const root = createRoot(body);
  flushSync(() => root.render(<App />));
  document.setViewport(640, 400, 1.0);
  document.resolve();
  const field = document.getElementById("field");
  const submit = document.getElementById("submit");
  if (field === null || submit === null) throw new Error("missing nodes");
  console.log("initial:", JSON.stringify(field.value), textOf("echo"));
  field.focus();
  document.dispatchTextInput("a");
  setTimeout(() => {
    console.log("after input:", JSON.stringify(field.value), textOf("echo"));
    submit.click();
  }, 5);
  setTimeout(() => {
    console.log("submitted:", textOf("submitted"));
  }, 10);
}
