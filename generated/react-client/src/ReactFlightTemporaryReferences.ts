interface Reference {}
export type TemporaryReferenceSet = Map<string, Reference | symbol>;
export function createTemporaryReferenceSet(): TemporaryReferenceSet {
  return new Map();
}
export function writeTemporaryReference(set: TemporaryReferenceSet, reference: string, object: Reference | symbol): void {
  set.set(reference, object);
}
export function readTemporaryReference<T>(set: TemporaryReferenceSet, reference: string): T {
  return set.get(reference) as unknown;
}