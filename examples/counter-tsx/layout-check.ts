import { init, document, window } from "@blitzts/dom";

function near(actual: number, expected: number, tol: number, msg: string): void {
  if (Math.abs(actual - expected) > tol) {
    throw new Error(msg + ": expected " + expected + ", got " + actual);
  }
}

init({ width: 800, height: 600, scale: 2 });

near(window.innerWidth, 800, 0.01, "innerWidth");
near(window.innerHeight, 600, 0.01, "innerHeight");
near(window.devicePixelRatio, 2, 0.01, "devicePixelRatio");

const box = document.createElement("div");
box.style.setProperty("width", "200px");
box.style.setProperty("height", "100px");
box.style.setProperty("padding", "10px");
box.style.setProperty("border", "5px solid red");
box.style.setProperty("overflow", "auto");
const body = document.body;
if (body === null) throw new Error("missing body");
body.appendChild(box);

const inner = document.createElement("div");
inner.style.setProperty("width", "400px");
inner.style.setProperty("height", "300px");
box.appendChild(inner);

document.resolve();

const r = box.getBoundingClientRect();
console.log("rect:", r.x, r.y, r.width, r.height);
console.log("offset:", box.offsetWidth, box.offsetHeight, box.offsetLeft, box.offsetTop);
console.log("client:", box.clientWidth, box.clientHeight);
console.log("scroll:", box.scrollWidth, box.scrollHeight, box.scrollLeft, box.scrollTop);
console.log("clientRects:", box.getClientRects().length);
near(r.width, box.offsetWidth, 0.01, "rect.width == offsetWidth");
near(r.height, box.offsetHeight, 0.01, "rect.height == offsetHeight");
near(box.getClientRects().length, 1, 0.01, "getClientRects length");

// Viewport scrolling shifts the viewport-relative rect and window.scrollX/Y.
window.scrollTo(17, 25);
const r2 = box.getBoundingClientRect();
console.log("after scrollTo(17,25):", window.scrollX, window.scrollY, r2.x, r2.y);
near(window.scrollX, 17, 0.01, "scrollX");
near(window.scrollY, 25, 0.01, "scrollY");
near(r.x - r2.x, 17, 0.01, "rect shifts by scrollX");
near(r.y - r2.y, 25, 0.01, "rect shifts by scrollY");

window.scrollBy(3, 5);
near(window.scrollX, 20, 0.01, "scrollBy x");
near(window.scrollY, 30, 0.01, "scrollBy y");

box.scrollTo(11, 13);
console.log("box.scrollTo(11,13):", box.scrollLeft, box.scrollTop);
near(box.scrollLeft, 11, 0.01, "element scrollLeft");
near(box.scrollTop, 13, 0.01, "element scrollTop");

box.scrollIntoView({ block: "center", inline: "nearest" });
console.log("after scrollIntoView:", window.scrollX, window.scrollY, box.getBoundingClientRect().y);

const first = body.firstChild;
const again = body.firstChild;
if (first === null || again === null) throw new Error("missing firstChild");
if (first !== again) throw new Error("interned wrappers must be identical by ===");
if (first !== box) throw new Error("firstChild must return the same object as createElement");
if (!first.isSameNode(again)) throw new Error("isSameNode must compare by handle");

// Removing evicts the subtree from the interning cache.
body.removeChild(box);
const afterRemove = body.firstChild;
if (afterRemove === box) throw new Error("removed node should no longer be cached");
console.log("interning OK");

console.log("layout-check OK");
