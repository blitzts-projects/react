import { enableSuspenseThrottleConfig } from './ReactFeatureFlags';
export const DEFAULT_SUSPENSE_THROTTLE_MS: number = 300;
const didWarnAboutInvalidThrottle: Set<string> = null as unknown;
export function getValidSuspenseThrottle(value: unknown): number | null {
  if (typeof value === 'number' && value >= 0 && value !== Infinity) {
    return value;
  }
  return null;
}
export function validateSuspenseThrottle(value: unknown, source: string): void {}