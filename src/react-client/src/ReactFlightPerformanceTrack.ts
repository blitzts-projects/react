import { ReactComponentInfo, ReactIOInfo, ReactAsyncInfo } from 'shared/ReactTypes';
import { enableProfilerTimer } from 'shared/ReactFeatureFlags';
import { addValueToProperties, addObjectToProperties } from 'shared/ReactPerformanceTrackProperties';
import { getIODescription } from 'shared/ReactIODescription';
const supportsUserTiming = enableProfilerTimer && typeof console !== 'undefined' && typeof console.timeStamp === 'function' && typeof performance !== 'undefined' && typeof performance.measure === 'function';
type ReactPerformanceMetadata = {
  version: 1;
  requestId: string | void;
  kind: "component" | "await";
  outcome: "completed" | "errored" | "aborted";
  environment: string | void;
};
function createReactMetadata(requestId: string | void, kind: unknown, outcome: unknown, environment: string | void): ReactPerformanceMetadata {
  return {
    version: 1,
    requestId,
    kind,
    outcome,
    environment
  };
}
const IO_TRACK = 'Server Requests ⚛';
const COMPONENTS_TRACK = 'Server Components ⚛';
export function markAllTracksInOrder() {
  if (supportsUserTiming) {
    console.timeStamp('Server Requests Track', 0.001, 0.001, IO_TRACK, undefined, 'primary-light');
    console.timeStamp('Server Components Track', 0.001, 0.001, 'Primary', COMPONENTS_TRACK, 'primary-light');
  }
}
const trackNames = ['Primary', 'Parallel', 'Parallel\u200b', 'Parallel\u200b\u200b', 'Parallel\u200b\u200b\u200b', 'Parallel\u200b\u200b\u200b\u200b', 'Parallel\u200b\u200b\u200b\u200b\u200b', 'Parallel\u200b\u200b\u200b\u200b\u200b\u200b', 'Parallel\u200b\u200b\u200b\u200b\u200b\u200b\u200b', 'Parallel\u200b\u200b\u200b\u200b\u200b\u200b\u200b\u200b'];
export function logComponentRender(componentInfo: ReactComponentInfo, trackIdx: number, startTime: number, endTime: number, childrenEndTime: number, rootEnv: string, requestId: string | void): void {
  if (supportsUserTiming && childrenEndTime >= 0 && trackIdx < 10) {
    const env = componentInfo.env;
    const name = componentInfo.name;
    const isPrimaryEnv = env === rootEnv;
    const selfTime = endTime - startTime;
    const color = selfTime < 0.5 ? isPrimaryEnv ? 'primary-light' : 'secondary-light' : selfTime < 50 ? isPrimaryEnv ? 'primary' : 'secondary' : selfTime < 500 ? isPrimaryEnv ? 'primary-dark' : 'secondary-dark' : 'error';
    const entryName = isPrimaryEnv || env === undefined ? name : name + ' [' + env + ']';
    const debugTask = componentInfo.debugTask;
    const measureName = '\u200b' + entryName;
    {
      console.timeStamp(measureName, startTime < 0 ? 0 : startTime, childrenEndTime, trackNames[trackIdx], COMPONENTS_TRACK, color);
    }
  }
}
export function logComponentAborted(componentInfo: ReactComponentInfo, trackIdx: number, startTime: number, endTime: number, childrenEndTime: number, rootEnv: string, requestId: string | void): void {
  if (supportsUserTiming) {
    const env = componentInfo.env;
    const name = componentInfo.name;
    const isPrimaryEnv = env === rootEnv;
    const entryName = isPrimaryEnv || env === undefined ? name : name + ' [' + env + ']';
    const measureName = '\u200b' + entryName;
    {
      console.timeStamp(measureName, startTime < 0 ? 0 : startTime, childrenEndTime, trackNames[trackIdx], COMPONENTS_TRACK, 'warning');
    }
  }
}
export function logComponentErrored(componentInfo: ReactComponentInfo, trackIdx: number, startTime: number, endTime: number, childrenEndTime: number, rootEnv: string, error: unknown, requestId: string | void): void {
  if (supportsUserTiming) {
    const env = componentInfo.env;
    const name = componentInfo.name;
    const isPrimaryEnv = env === rootEnv;
    const entryName = isPrimaryEnv || env === undefined ? name : name + ' [' + env + ']';
    const measureName = '\u200b' + entryName;
    {
      console.timeStamp(measureName, startTime < 0 ? 0 : startTime, childrenEndTime, trackNames[trackIdx], COMPONENTS_TRACK, 'error');
    }
  }
}
export function logDedupedComponentRender(componentInfo: ReactComponentInfo, trackIdx: number, startTime: number, endTime: number, rootEnv: string): void {
  if (supportsUserTiming && endTime >= 0 && trackIdx < 10) {
    const env = componentInfo.env;
    const name = componentInfo.name;
    const isPrimaryEnv = env === rootEnv;
    const color = isPrimaryEnv ? 'primary-light' : 'secondary-light';
    const entryName = name + ' [deduped]';
    const debugTask = componentInfo.debugTask;
    {
      console.timeStamp(entryName, startTime < 0 ? 0 : startTime, endTime, trackNames[trackIdx], COMPONENTS_TRACK, color);
    }
  }
}
function getIOColor(functionName: string): "tertiary-light" | "tertiary" | "tertiary-dark" {
  switch (functionName.charCodeAt(0) % 3) {
    case 0:
      return 'tertiary-light';
    case 1:
      return 'tertiary';
    default:
      return 'tertiary-dark';
  }
}
function getIOLongName(ioInfo: ReactIOInfo, description: string, env: void | string, rootEnv: string): string {
  const name = ioInfo.name;
  const longName = description === '' ? name : name + ' (' + description + ')';
  const isPrimaryEnv = env === rootEnv;
  return isPrimaryEnv || env === undefined ? longName : longName + ' [' + env + ']';
}
function getIOShortName(ioInfo: ReactIOInfo, description: string, env: void | string, rootEnv: string): string {
  const name = ioInfo.name;
  const isPrimaryEnv = env === rootEnv;
  const envSuffix = isPrimaryEnv || env === undefined ? '' : ' [' + env + ']';
  let desc = '';
  const descMaxLength = 30 - name.length - envSuffix.length;
  if (descMaxLength > 1) {
    const l = description.length;
    if (l > 0 && l <= descMaxLength) {
      desc = ' (' + description + ')';
    } else if (description.startsWith('http://') || description.startsWith('https://') || description.startsWith('/')) {
      let queryIdx = description.indexOf('?');
      if (queryIdx === -1) {
        queryIdx = description.length;
      }
      if (description.charCodeAt(queryIdx - 1) === 47) {
        queryIdx--;
      }
      const slashIdx = description.lastIndexOf('/', queryIdx - 1);
      if (queryIdx - slashIdx < descMaxLength) {
        desc = ' (…' + description.slice(slashIdx, queryIdx) + ')';
      } else {
        const start = description.slice(slashIdx, slashIdx + descMaxLength / 2);
        const end = description.slice(queryIdx - descMaxLength / 2, queryIdx);
        desc = ' (' + (slashIdx > 0 ? '…' : '') + start + '…' + end + ')';
      }
    }
  }
  return name + desc + envSuffix;
}
export function logComponentAwaitAborted(asyncInfo: ReactAsyncInfo, trackIdx: number, startTime: number, endTime: number, rootEnv: string, requestId: string | void): void {
  if (supportsUserTiming && endTime > 0) {
    const entryName = 'await ' + getIOShortName(asyncInfo.awaited, '', asyncInfo.env, rootEnv);
    const debugTask = asyncInfo.debugTask || asyncInfo.awaited.debugTask;
    {
      console.timeStamp(entryName, startTime < 0 ? 0 : startTime, endTime, trackNames[trackIdx], COMPONENTS_TRACK, 'warning');
    }
  }
}
export function logComponentAwaitErrored(asyncInfo: ReactAsyncInfo, trackIdx: number, startTime: number, endTime: number, rootEnv: string, error: unknown, requestId: string | void): void {
  if (supportsUserTiming && endTime > 0) {
    const description = getIODescription(error);
    const entryName = 'await ' + getIOShortName(asyncInfo.awaited, description, asyncInfo.env, rootEnv);
    const debugTask = asyncInfo.debugTask || asyncInfo.awaited.debugTask;
    {
      console.timeStamp(entryName, startTime < 0 ? 0 : startTime, endTime, trackNames[trackIdx], COMPONENTS_TRACK, 'error');
    }
  }
}
export function logComponentAwait(asyncInfo: ReactAsyncInfo, trackIdx: number, startTime: number, endTime: number, rootEnv: string, value: unknown, requestId: string | void): void {
  if (supportsUserTiming && endTime > 0) {
    const description = getIODescription(value);
    const name = getIOShortName(asyncInfo.awaited, description, asyncInfo.env, rootEnv);
    const entryName = 'await ' + name;
    const color = getIOColor(name);
    const debugTask = asyncInfo.debugTask || asyncInfo.awaited.debugTask;
    {
      console.timeStamp(entryName, startTime < 0 ? 0 : startTime, endTime, trackNames[trackIdx], COMPONENTS_TRACK, color);
    }
  }
}
export function logIOInfoErrored(ioInfo: ReactIOInfo, rootEnv: string, error: unknown): void {
  const startTime = ioInfo.start;
  const endTime = ioInfo.end;
  if (supportsUserTiming && endTime >= 0) {
    const description = getIODescription(error);
    const entryName = getIOShortName(ioInfo, description, ioInfo.env, rootEnv);
    const debugTask = ioInfo.debugTask;
    const measureName = '\u200b' + entryName;
    {
      console.timeStamp(measureName, startTime < 0 ? 0 : startTime, endTime, IO_TRACK, undefined, 'error');
    }
  }
}
export function logIOInfo(ioInfo: ReactIOInfo, rootEnv: string, value: unknown): void {
  const startTime = ioInfo.start;
  const endTime = ioInfo.end;
  if (supportsUserTiming && endTime >= 0) {
    const description = getIODescription(value);
    const entryName = getIOShortName(ioInfo, description, ioInfo.env, rootEnv);
    const color = getIOColor(entryName);
    const debugTask = ioInfo.debugTask;
    const measureName = '\u200b' + entryName;
    {
      console.timeStamp(measureName, startTime < 0 ? 0 : startTime, endTime, IO_TRACK, undefined, color);
    }
  }
}