export const BIT_LEDGER = 0;
export const MASK_LEDGER = 1;
export const MIN_LEDGER = 2;
export const MAX_LEDGER = 3;
export const SET_LEDGER = 4;
export type LedgerKind = 0 | 1 | 2 | 3 | 4;
export type Ledger<E> = {
  kind: LedgerKind;
};
export type LedgerTotals<V extends Ledger<never>[]> = unknown;
export type LedgerTotal = {
  $$typeof: symbol;
  type: Ledger<never>;
  then: () => unknown;
};
export type LedgerDataObject<T> = {
  $$typeof: symbol;
  totals: Array<LedgerTotal>;
  input: T;
};
export type LedgerCell = {
  kind: 0;
  state: boolean;
} | {
  kind: 1;
  state: number;
} | {
  kind: 2;
  state: null | number;
} | {
  kind: 3;
  state: null | number;
} | {
  kind: 4;
  state: Set<unknown>;
};
export function createLedgerCell(type: Ledger<never>): LedgerCell {
  switch (type.kind) {
    case BIT_LEDGER:
      return {
        kind: BIT_LEDGER,
        state: false
      };
    case MASK_LEDGER:
      return {
        kind: MASK_LEDGER,
        state: 0
      };
    case MIN_LEDGER:
      return {
        kind: MIN_LEDGER,
        state: null
      };
    case MAX_LEDGER:
      return {
        kind: MAX_LEDGER,
        state: null
      };
    default:
      return {
        kind: SET_LEDGER,
        state: new Set()
      };
  }
}
export function cloneLedgerCellValue(cell: LedgerCell): boolean | number | null | Set<unknown> {
  return cell.kind === SET_LEDGER ? new Set(cell.state) : cell.state;
}
export type UnitRecord = {
  children: null | Array<UnitRecord>;
  capturedLedgers: null | Array<Ledger<never>>;
  cells: null | Map<Ledger<never>, LedgerCell>;
  references: null | Array<UnitRecord>;
  isQueued: boolean;
  nextDirty: null | UnitRecord;
  newEntries: null | Map<Ledger<never>, Array<unknown>>;
};
export type LedgerGraph = {
  totals: $ReadOnlyMap<number, LedgerTotalRecord>;
  isTracking: boolean;
  dirtyUnits: null | UnitRecord;
  closed: boolean;
};
export type LedgerTotalRecord = {
  type: Ledger<never>;
  pendingCaptureUnits: Array<UnitRecord>;
  graph: null | LedgerGraph;
  cell: null | LedgerCell;
  visitedUnits: null | WeakSet<UnitRecord>;
  entries: null | Array<unknown>;
};
export type DecodedLedgerTotal = {
  $$typeof: symbol;
  total: LedgerTotalRecord;
};
export function readLedgerTotal(total: LedgerTotalRecord): LedgerCell {
  const graph = total.graph;
  if (graph !== null) {
    const dirty = graph.dirtyUnits;
    if (dirty !== null) {
      graph.totals.forEach(record => {
        updateLedgerTotal(record, dirty);
      });
      let unit: null | UnitRecord = dirty;
      while (unit !== null) {
        const next = unit.nextDirty;
        unit.isQueued = false;
        unit.nextDirty = null;
        unit.newEntries = null;
        unit = next;
      }
      graph.dirtyUnits = null;
    }
  }
  let cell = total.cell;
  if (cell === null) {
    total.cell = cell = createLedgerCell(total.type);
    total.visitedUnits = new WeakSet();
    updateLedgerTotal(total, null);
  }
  if (graph !== null) {
    if (graph.closed) {
      total.graph = null;
      total.visitedUnits = null;
    } else if (!graph.isTracking) {
      graph.isTracking = true;
    }
  }
  return cell;
}
function updateLedgerTotal(total: LedgerTotalRecord, dirty: null | UnitRecord): void {
  const acc = total.cell;
  const visitedUnits = total.visitedUnits;
  if (acc === null || visitedUnits === null) {
    return;
  }
  const type = total.type;
  const queue: Array<UnitRecord> = [];
  let changed: null | UnitRecord = dirty;
  while (changed !== null) {
    if (visitedUnits.has(changed)) {
      queue.push(changed);
    }
    changed = changed.nextDirty;
  }
  const revisited = queue.length;
  const pendingCaptureUnits = total.pendingCaptureUnits;
  for (let i = 0; i < pendingCaptureUnits.length; i++) {
    const unit = pendingCaptureUnits[i];
    if (!visitedUnits.has(unit)) {
      visitedUnits.add(unit);
      queue.push(unit);
    }
  }
  const addSetEntry = (entry: unknown) => {
    const accumulated: Set<unknown> = (acc as unknown).state;
    const log = total.entries;
    if (log === null) {
      accumulated.add(entry);
    } else if (!accumulated.has(entry)) {
      accumulated.add(entry);
      log.push(entry);
    }
  };
  for (let i = 0; i < queue.length; i++) {
    const unit = queue[i];
    const cells = unit.cells;
    const cell = cells === null ? undefined : cells.get(type);
    if (cell !== undefined) {
      const source = cell as unknown;
      switch (acc.kind) {
        case BIT_LEDGER:
          acc.state = acc.state || source.state;
          break;
        case MASK_LEDGER:
          acc.state = (acc.state | source.state) >>> 0;
          break;
        case MIN_LEDGER:
          {
            const state: null | number = source.state;
            const previous = acc.state;
            if (state !== null && (previous === null || state < previous)) {
              acc.state = state;
            }
            break;
          }
        case MAX_LEDGER:
          {
            const state: null | number = source.state;
            const previous = acc.state;
            if (state !== null && (previous === null || state > previous)) {
              acc.state = state;
            }
            break;
          }
        case SET_LEDGER:
          {
            if (i < revisited) {
              const newEntries = unit.newEntries;
              const entries = newEntries === null ? undefined : newEntries.get(type);
              if (entries !== undefined) {
                entries.forEach(addSetEntry);
              }
            } else {
              const state: Set<unknown> = source.state;
              state.forEach(addSetEntry);
            }
            break;
          }
      }
    }
    const references = unit.references;
    if (references !== null) {
      for (let j = 0; j < references.length; j++) {
        const target = references[j];
        if (!visitedUnits.has(target)) {
          visitedUnits.add(target);
          queue.push(target);
        }
      }
    }
    const children = unit.children;
    if (children !== null) {
      for (let j = 0; j < children.length; j++) {
        const child = children[j];
        const capturedLedgers = child.capturedLedgers;
        if (capturedLedgers !== null && capturedLedgers.indexOf(type) !== -1) {
          continue;
        }
        if (!visitedUnits.has(child)) {
          visitedUnits.add(child);
          queue.push(child);
        }
      }
    }
  }
  pendingCaptureUnits.length = 0;
}
export type LedgerEntryWireForm = string | number | boolean | null;
export type LedgerDelta = number | string | Array<LedgerEntryWireForm>;
export type LedgerUnitDeclaration = [null | string, Array<string>];
export type LedgerDeltaRow = [string, LedgerDelta];
export type LedgerReferencesRow = Array<string>;