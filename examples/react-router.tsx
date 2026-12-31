/// <reference path="../vendor/blitz-scriptc/blitz.d.ts" />
/**
 * Declarative SPA routing on Blitz DOM: `@blitzts/react-router` (trimmed from
 * react-router@8.5.5 TypeScript sources) over Web-compatible `window.location`
 * and `window.history`. No JS output — JSX and types stay intact for scriptc.
 */
import { createElement } from "@blitzts/react";
import { createRoot, flushSync } from "@blitzts/react-dom";
import { init, document, window } from "../vendor/blitz-scriptc/dom.ts";
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "@blitzts/react-router";

init({
  html: `<!doctype html><html><head><title>React Router on Blitz</title></head><body></body></html>`,
  url: "http://localhost/",
  width: 640,
  height: 400,
});

function Home(): JSX.Element {
  return (
    <div>
      <h1>Home</h1>
      <Link id="to-user" to="/users/42?tab=posts">Open user 42</Link>
    </div>
  );
}

function User(): JSX.Element {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div>
      <h1>User {id}</h1>
      <p id="route-info">{location.pathname + location.search}</p>
      <p id="tab">{searchParams.get("tab")}</p>
      <button id="switch-tab" onClick={() => setSearchParams({ tab: "settings" })}>
        Settings
      </button>
      <button id="go-home" onClick={() => navigate("/")}>Home</button>
    </div>
  );
}

function App(): JSX.Element {
  return (
    <BrowserRouter>
      <nav>
        <NavLink id="nav-home" to="/" end>Home</NavLink>
        <NavLink id="nav-user" to="/users/42">User</NavLink>
      </nav>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/users/:id" element={<User />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

const body = document.body;
if (body === null) throw new Error("missing body");
const root = createRoot(body);
flushSync(() => root.render(<App />));

console.log("initial:", window.location.href, body.textContent);
const toUser = document.getElementById("to-user");
if (toUser !== null) toUser.click();
console.log("after link click:", window.location.href, body.textContent);
window.history.back();
console.log("after back:", window.location.href);
