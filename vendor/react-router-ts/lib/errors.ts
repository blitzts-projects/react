// Trimmed from react-router@8.5.5 (lib/errors.ts) for @blitzts/react-router.

import { ErrorResponseImpl } from "./router/utils";

const ERROR_DIGEST_BASE = "REACT_ROUTER_ERROR";
 // 18
const ERROR_DIGEST_REDIRECT = "REDIRECT";
 // 8
const ERROR_DIGEST_ROUTE_ERROR_RESPONSE = "ROUTE_ERROR_RESPONSE";

export function decodeRedirectErrorDigest(digest: string):
  | undefined
  | {
      status: number;
      statusText: string;
      location: string;
      reloadDocument: boolean;
      replace: boolean;
    } {
  if (digest.startsWith(`${ERROR_DIGEST_BASE}:${ERROR_DIGEST_REDIRECT}:{`)) {
    try {
      let parsed = JSON.parse(digest.slice(28));
      if (
        typeof parsed === "object" &&
        parsed &&
        typeof parsed.status === "number" &&
        typeof parsed.statusText === "string" &&
        typeof parsed.location === "string" &&
        typeof parsed.reloadDocument === "boolean" &&
        typeof parsed.replace === "boolean"
      ) {
        return parsed;
      }
    } catch {}
  }
}

export function decodeRouteErrorResponseDigest(
  digest: string,
): undefined | ErrorResponseImpl {
  if (
    digest.startsWith(
      `${ERROR_DIGEST_BASE}:${ERROR_DIGEST_ROUTE_ERROR_RESPONSE}:{`,
    )
  ) {
    try {
      let parsed = JSON.parse(digest.slice(40));
      if (
        typeof parsed === "object" &&
        parsed &&
        typeof parsed.status === "number" &&
        typeof parsed.statusText === "string"
      ) {
        return new ErrorResponseImpl(
          parsed.status,
          parsed.statusText,
          parsed.data,
        );
      }
    } catch {}
  }
}
