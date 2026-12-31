import { Thenable } from 'shared/ReactTypes';
import { FlightTee, FlightTeeDispatcher, FlightTeeRow } from 'shared/ReactFlightTee';
import { Response, StreamState, RowInitialization } from './ReactFlightClient';
import { FLIGHT_TEE_VERSION } from 'shared/ReactFlightTee';
import { enableFlightTee } from 'shared/ReactFeatureFlags';
import { createStreamState, getRoot, processStringChunk, processWireText, processWireBinary, setReaderContext, beginRow, endRow, abortRow, failRow, beginElement, completeElement, decodeModelString, ELEMENT_FIELDS, close, reportGlobalError, retainResponse } from './ReactFlightClient';
type TeeInstance = {
  _version: string;
  _dispatcher: FlightTeeDispatcher;
  _elementFields: unknown;
  _response: Response;
  _retainedResponse: unknown;
  _streamState: StreamState;
  _connected: boolean;
  _read: boolean;
  _readerTasks: null | Array<() => void>;
  _rows: Array<RowInitialization>;
  _failed: boolean;
  _ended: boolean;
  _rowsByValue: number;
};
function failTee(tee: TeeInstance, error: unknown): void {
  if (!tee._failed) {
    tee._failed = true;
    try {
      reportGlobalError(tee._response, error as unknown);
    } catch (x) {}
    endTee(tee);
  }
}
function endTee(tee: TeeInstance): void {
  if (!tee._ended) {
    tee._ended = true;
    if (tee._read) {
      setReaderContext(tee._response, null);
    }
  }
}
function failCurrentRow(tee: TeeInstance, error: unknown): void {
  const rows = tee._rows;
  if (rows.length > 0) {
    failRow(rows[rows.length - 1], error);
  } else {
    failTee(tee, error);
  }
}
function connect(flightTee: FlightTee): boolean {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._connected) {
    return false;
  }
  tee._connected = true;
  return true;
}
function teeBeginRow(flightTee: FlightTee, id: number): null | FlightTeeRow {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._failed) {
    return null;
  }
  let row;
  try {
    row = beginRow(tee._response, id);
  } catch (x) {
    failTee(tee, x);
    return null;
  }
  if (row !== null) {
    tee._rows.push(row);
  }
  return row as unknown;
}
function teeEndRow(flightTee: FlightTee, row: FlightTeeRow, value: unknown): void {
  const tee: TeeInstance = flightTee as unknown;
  tee._rows.pop();
  tee._rowsByValue++;
  try {
    endRow(tee._response, tee._streamState, row as unknown as RowInitialization, value);
  } catch (x) {
    failTee(tee, x);
  }
}
function teeAbortRow(flightTee: FlightTee, row: FlightTeeRow): void {
  const tee: TeeInstance = flightTee as unknown;
  tee._rows.pop();
  try {
    abortRow(tee._response, row as unknown as RowInitialization);
  } catch (x) {}
}
function teeBeginElement(flightTee: FlightTee): void {
  beginElement();
}
function teeCompleteElement(flightTee: FlightTee, type: unknown, key: unknown, props: unknown, owner: unknown, stack: unknown, validated: number): unknown {
  const tee: TeeInstance = flightTee as unknown;
  try {
    return completeElement(tee._response, type, key, props, owner as unknown, stack as unknown, validated as unknown);
  } catch (x) {
    failCurrentRow(tee, x);
    return null;
  }
}
function teeDecode(flightTee: FlightTee, parent: unknown, key: string, value: string): unknown {
  const tee: TeeInstance = flightTee as unknown;
  try {
    return decodeModelString(tee._response, parent, key, value);
  } catch (x) {
    failCurrentRow(tee, x);
    return null;
  }
}
function teeRow(flightTee: FlightTee, row: string): void {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._failed) {
    return;
  }
  try {
    processStringChunk(tee._response, tee._streamState, row);
  } catch (x) {
    failTee(tee, x);
  }
}
function teeText(flightTee: FlightTee, id: number, text: string): void {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._failed) {
    return;
  }
  try {
    processWireText(tee._response, tee._streamState, id, text);
  } catch (x) {
    failTee(tee, x);
  }
}
function teeBinary(flightTee: FlightTee, id: number, tag: number, bytes: Uint8Array): void {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._failed) {
    return;
  }
  try {
    processWireBinary(tee._response, tee._streamState, id, tag, bytes);
  } catch (x) {
    failTee(tee, x);
  }
}
function teeClose(flightTee: FlightTee): void {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._failed) {
    return;
  }
  try {
    close(tee._response);
  } catch (x) {
    failTee(tee, x);
    return;
  }
  endTee(tee);
}
function teeError(flightTee: FlightTee, error: unknown): void {
  const tee: TeeInstance = flightTee as unknown;
  failTee(tee, error);
}
export const teeDispatcher: FlightTeeDispatcher = Object.freeze({
  c: connect,
  b: teeBeginRow,
  f: teeEndRow,
  a: teeAbortRow,
  e: teeBeginElement,
  m: teeCompleteElement,
  d: teeDecode,
  w: teeRow,
  t: teeText,
  y: teeBinary,
  C: teeClose,
  X: teeError
});
export function createTee(response: Response): FlightTee {
  if (!enableFlightTee) {
    throw new Error('createTee is not supported in this build of React.');
  }
  const readerTasks: Array<() => void> = [];
  const tee: TeeInstance = {
    _version: FLIGHT_TEE_VERSION,
    _dispatcher: teeDispatcher,
    _elementFields: ELEMENT_FIELDS,
    _response: response,
    _retainedResponse: retainResponse(response),
    _streamState: createStreamState(response, null),
    _connected: false,
    _read: false,
    _readerTasks: readerTasks,
    _rows: [],
    _failed: false,
    _ended: false,
    _rowsByValue: 0
  };
  setReaderContext(response, task => {
    readerTasks.push(task);
  });
  return tee;
}
export function createFromTee<T>(flightTee: FlightTee, runInReaderContext: (task: () => void) => void): Thenable<T> {
  const tee: TeeInstance = flightTee as unknown;
  if (tee._read) {
    throw new Error('A Flight tee can only be read once. Read any later copies from the stream.');
  }
  if (!tee._connected) {
    throw new Error('The tee has not been passed to a render. Pass it as the `tee` option ' + 'of a Flight render before reading it.');
  }
  tee._read = true;
  tee._retainedResponse = null;
  const readerTasks = tee._readerTasks;
  tee._readerTasks = null;
  if (!tee._ended) {
    setReaderContext(tee._response, runInReaderContext);
  }
  if (readerTasks !== null) {
    for (let i = 0; i < readerTasks.length; i++) {
      runInReaderContext(readerTasks[i]);
    }
  }
  return getRoot(tee._response);
}