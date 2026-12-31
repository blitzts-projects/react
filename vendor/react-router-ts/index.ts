/**
 * @blitzts/react-router — SPA client API surface, trimmed from react-router@8.5.5.
 *
 * Declarative routing for React 19 + Blitz's Web-compatible `window.location` /
 * `window.history`. Ships uncompiled TypeScript for scriptc AOT.
 */

export { Action as NavigationType, createPath, parsePath } from "./lib/router/history.ts";
export type {
  BrowserHistory,
  HashHistory,
  History,
  InitialEntry,
  Listener,
  Location,
  MemoryHistory,
  Path,
  To,
  Update,
} from "./lib/router/history.ts";

export { createContext, RouterContextProvider } from "./lib/router/utils.ts";
export {
  data,
  generatePath,
  isRouteErrorResponse,
  matchPath,
  matchRoutes,
  redirect,
  replace,
  resolvePath,
} from "./lib/router/utils.ts";
export type {
  ActionFunction,
  ActionFunctionArgs,
  ErrorResponse,
  LoaderFunction,
  LoaderFunctionArgs,
  Params,
  PathMatch,
  PathPattern,
  RedirectFunction,
  RouteMatch,
  RouteObject,
  ShouldRevalidateFunction,
} from "./lib/router/utils.ts";

export type { NavigateOptions, Navigator } from "./lib/context.ts";
export { AwaitContextProvider } from "./lib/context.ts";

export {
  Await,
  MemoryRouter,
  Navigate,
  Outlet,
  Route,
  Router,
  Routes,
  createRoutesFromChildren,
  createRoutesFromElements,
  renderMatches,
} from "./lib/components.tsx";
export type {
  AwaitProps,
  IndexRouteProps,
  LayoutRouteProps,
  NavigateProps,
  OutletProps,
  PathRouteProps,
  RouteProps,
  RouterProps,
  RoutesProps,
} from "./lib/components.tsx";

export type { NavigateFunction } from "./lib/hooks.tsx";
export {
  useAsyncError,
  useAsyncValue,
  useHref,
  useInRouterContext,
  useLocation,
  useMatch,
  useNavigate,
  useNavigationType,
  useOutlet,
  useOutletContext,
  useParams,
  useResolvedPath,
  useRoutes,
} from "./lib/hooks.tsx";

export {
  BrowserRouter,
  HashRouter,
  Link,
  NavLink,
  useBeforeUnload,
  useLinkClickHandler,
  useSearchParams,
} from "./lib/dom/lib.tsx";
export type {
  BrowserRouterProps,
  HashRouterProps,
  LinkProps,
  NavLinkProps,
  NavLinkRenderProps,
  SetURLSearchParams,
} from "./lib/dom/lib.tsx";

export { createSearchParams } from "./lib/dom/dom.ts";
export type { ParamKeyValuePair, URLSearchParamsInit } from "./lib/dom/dom.ts";
