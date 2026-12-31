/// <reference path="../vendor/blitz-scriptc/blitz.d.ts" />
/** React + React-DOM on scriptc + Blitz DOM: interactive counter renders to PNG. */

import { init, document } from "../vendor/blitz-scriptc/dom.ts";
import { createElement, useState, useEffect, Fragment, ReactNode } from "../runtime/react.ts";
import { createRoot, flushSync } from "../runtime/react-dom.ts";

init({
  html: `<!doctype html><html><head><title>React on Blitz</title></head>
    <body style="margin:0;background:#f1f5f9;font-family:sans-serif"></body></html>`,
  width: 640,
  height: 360,
});

function App(): ReactNode {
  const [count, setCount] = useState(0);
  const [label, setLabel] = useState("React + scriptc + Blitz");

  useEffect(() => {
    console.log("mounted:", label);
  }, []);

  const root = createElement("div", {
    style: {
      padding: "32px",
      backgroundColor: "#ffffff",
      borderRadius: "16px",
      margin: "32px",
      border: "1px solid #e2e8f0",
    },
  },
    createElement("h1", {
      style: { fontSize: "28px", fontWeight: "bold", color: "#0f172a", marginBottom: "12px" },
    }, label),
    createElement("p", {
      style: { fontSize: "16px", color: "#475569", marginBottom: "24px" },
    }, "Full React API compiled statically with scriptc. Count = ", String(count)),
    createElement("div", { style: { display: "flex", gap: "12px" } },
      createElement("button", {
        id: "inc",
        style: {
          padding: "10px 20px", backgroundColor: "#2563eb", color: "#ffffff",
          borderRadius: "8px", border: "none", fontSize: "16px",
        },
        onClick: () => setCount(count + 1),
      }, "Increment"),
      createElement("button", {
        style: {
          padding: "10px 20px", backgroundColor: "#e2e8f0", color: "#0f172a",
          borderRadius: "8px", border: "none", fontSize: "16px",
        },
        onClick: () => setCount(0),
      }, "Reset"),
    ),
  );
  return createElement(Fragment, null, root);
}

const body = document.body;
if (body === null) throw new Error("missing body");
const root = createRoot(body);
flushSync(() => root.render(createElement(App, null)));

document.resolve(1000);
console.log("initial DOM:", body.textContent);
const inc = document.getElementById("inc");
if (inc !== null) inc.click();
console.log("after click:", body.textContent);
document.resolve(1016);
document.savePng("/workspace/blitz-dashboards/react-counter.png");
