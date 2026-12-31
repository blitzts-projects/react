import ReactVersion from 'shared/ReactVersion';
export const FLIGHT_TEE_VERSION: string = ReactVersion;
export type FlightTeeDispatcher = {
  c: (tee: FlightTee) => boolean;
  b: (tee: FlightTee, id: number) => null | FlightTeeRow;
  f: (tee: FlightTee, row: FlightTeeRow, value: unknown) => void;
  a: (tee: FlightTee, row: FlightTeeRow) => void;
  e: (tee: FlightTee) => void;
  m: (tee: FlightTee, type: unknown, key: unknown, props: unknown, owner: unknown, stack: unknown, validated: number) => unknown;
  d: (tee: FlightTee, parent: unknown, key: string, value: string) => unknown;
  w: (tee: FlightTee, row: string) => void;
  t: (tee: FlightTee, id: number, text: string) => void;
  y: (tee: FlightTee, id: number, tag: number, bytes: Uint8Array) => void;
  C: (tee: FlightTee) => void;
  X: (tee: FlightTee, error: unknown) => void;
};
export type FlightTee = {
  _version: string;
  _dispatcher: FlightTeeDispatcher;
  _elementFields: unknown;
};
export type FlightTeeRow = {};