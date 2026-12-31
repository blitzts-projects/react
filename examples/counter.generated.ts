/// <reference path="../vendor/blitz-scriptc/blitz.d.ts" />
/** Vite-style TSX entry: codemod to strict native TS with `init({ html, css })`. */
interface ImportMeta {
    readonly env: {
        readonly VITE_APP_TITLE: string;
    };
    readonly hot?: {
        accept(): void;
    };
}
import styles from "./counter.module.generated.ts";
import { init, document } from "../vendor/blitz-scriptc/dom.ts";
import { createElement, useEffect, useState, ReactNode } from "../runtime/react.ts";
import { createRoot, flushSync } from "../runtime/react-dom.ts";
import { APP_CSS } from "./counter.generated.css.ts";
init({
    html: `<!doctype html><html><head><title>React on Blitz</title></head><body></body></html>`,
    css: APP_CSS,
    width: 640,
    height: 360,
});
function App(): ReactNode {
    const [count, setCount] = useState(0);
    const title: string = "React + scriptc + Blitz";
    useEffect(() => {
        console.log("mounted:", title);
    }, []);
    return (createElement("div", { "className": styles.card }, createElement("h1", { "className": styles.title }, title), createElement("p", { "className": styles.subtitle }, "Full React API compiled statically with scriptc. Count =", String(count)), createElement("div", { "className": styles.actions }, createElement("button", { "id": "inc", "className": styles.button, "onClick": () => setCount(count + 1) }, "Increment"), createElement("button", { "className": styles.button, "onClick": () => setCount(0) }, "Reset"))));
}
const body = document.body;
if (body === null)
    throw new Error("missing body");
const root = createRoot(body);
flushSync(() => root.render(createElement(App, null)));
document.resolve(1000);
console.log("initial DOM:", body.textContent);
const inc = document.getElementById("inc");
if (inc !== null)
    inc.click();
console.log("after click:", body.textContent);
document.resolve(1016);
document.savePng("/workspace/blitz-dashboards/react-counter.png");
