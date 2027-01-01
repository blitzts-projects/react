//! Mutation notification hub shared by `dom.ts` and `observers.ts`.
//! Uses a structural target reference so neither module forms an import cycle.

export const MUTATION_CHILD_LIST = "childList";
export const MUTATION_ATTRIBUTES = "attributes";
export const MUTATION_CHARACTER_DATA = "characterData";

export interface MutationTarget {
  handle: number;
  doc: number;
}

export interface MutationRecord {
  type: string;
  target: MutationTarget;
  attributeName: string;
}

let nextHookId = 1;
const hooks = new Map<number, (record: MutationRecord) => void>();

export function addMutationHook(hook: (record: MutationRecord) => void): number {
  const id = nextHookId++;
  hooks.set(id, hook);
  return id;
}

export function removeMutationHook(id: number): void {
  hooks.delete(id);
}

export function emitMutation(
  type: string,
  handle: number,
  doc: number,
  attributeName: string = "",
): void {
  if (hooks.size === 0) return;
  const record: MutationRecord = { type, target: { handle, doc }, attributeName };
  const list: ((record: MutationRecord) => void)[] = [];
  hooks.forEach((hook) => list.push(hook));
  for (let i = 0; i < list.length; i++) list[i](record);
}
