import { PDA_MSG } from './pda-messages';

export type ScanPhase = 'NEED_LOCATION' | 'NEED_SKU' | 'COMPLETE';

export interface PickLineView {
  id: string;
  locationCode: string;
  skuBarcodes: string[];
  skuName?: string;
  qty: number;
  status: string;
  /** 本地连扫累加，未提交前不改后端 qty */
  scannedQty: number;
}

export interface ScanMachineState {
  phase: ScanPhase;
  lockedLocation: string | null;
  lines: PickLineView[];
}

export type ScanFocus = 'location' | 'sku';

export interface ScanMachineResult {
  state: ScanMachineState;
  focus: ScanFocus;
  toast?: { level: 'success' | 'warn' | 'error' | 'info'; message: string };
  fieldError?: { field: ScanFocus; message: string };
  /** 满量后交给页面提交 scan-pick */
  confirm?: {
    taskId: string;
    locationCode: string;
    skuBarcode: string;
    pickedQty: number;
  };
  qtyProgress?: { taskId: string; scanned: number; required: number };
}

function norm(code: string): string {
  return code.trim();
}

function barcodesOf(line: PickLineView): string[] {
  return line.skuBarcodes.map((b) => b.trim()).filter(Boolean);
}

function skuMatches(line: PickLineView, code: string): boolean {
  const c = norm(code);
  return barcodesOf(line).some((b) => b === c);
}

export function pendingLines(lines: PickLineView[]): PickLineView[] {
  return lines.filter((l) => l.status !== 'PICKED' && l.scannedQty < l.qty);
}

export function pendingAtLocation(lines: PickLineView[], location: string): PickLineView[] {
  return pendingLines(lines).filter((l) => l.locationCode === location);
}

export function nextLocation(lines: PickLineView[]): string | undefined {
  const pending = pendingLines(lines);
  if (!pending.length) return undefined;
  const codes = [...new Set(pending.map((l) => l.locationCode))].sort((a, b) =>
    a.localeCompare(b, 'en'),
  );
  return codes[0];
}

export function routeLocations(lines: PickLineView[]): string[] {
  return [...new Set(lines.map((l) => l.locationCode))].sort((a, b) =>
    a.localeCompare(b, 'en'),
  );
}

export function looksLikeLocationCode(code: string): boolean {
  const c = norm(code);
  return /^\d{2}-\d{2}-\d{2}/.test(c) || /^(LOC|KW|BIN)[-_]/i.test(c);
}

type ScanKind =
  | { kind: 'CURRENT_LOCATION' }
  | { kind: 'OTHER_LOCATION'; locationCode: string }
  | { kind: 'PENDING_SKU'; line: PickLineView }
  | { kind: 'COMPLETED_SKU'; line: PickLineView }
  | { kind: 'UNKNOWN' };

function classify(code: string, state: ScanMachineState): ScanKind {
  const c = norm(code);
  if (!c) return { kind: 'UNKNOWN' };

  const locationCodes = [...new Set(state.lines.map((l) => l.locationCode))];
  if (state.lockedLocation && c === state.lockedLocation) {
    return { kind: 'CURRENT_LOCATION' };
  }
  if (locationCodes.includes(c)) {
    return { kind: 'OTHER_LOCATION', locationCode: c };
  }

  const atLoc = state.lockedLocation
    ? state.lines.filter((l) => l.locationCode === state.lockedLocation)
    : state.lines;

  const pendingSku = atLoc.find(
    (l) => skuMatches(l, c) && l.status !== 'PICKED' && l.scannedQty < l.qty,
  );
  if (pendingSku) return { kind: 'PENDING_SKU', line: pendingSku };

  const completedSku = atLoc.find(
    (l) => skuMatches(l, c) && (l.status === 'PICKED' || l.scannedQty >= l.qty),
  );
  if (completedSku) return { kind: 'COMPLETED_SKU', line: completedSku };

  const pendingAnywhere = state.lines.find(
    (l) => skuMatches(l, c) && l.status !== 'PICKED' && l.scannedQty < l.qty,
  );
  if (pendingAnywhere) return { kind: 'PENDING_SKU', line: pendingAnywhere };

  const completedAnywhere = state.lines.find((l) => skuMatches(l, c));
  if (completedAnywhere) return { kind: 'COMPLETED_SKU', line: completedAnywhere };

  if (looksLikeLocationCode(c)) {
    return { kind: 'OTHER_LOCATION', locationCode: c };
  }

  return { kind: 'UNKNOWN' };
}

function withFocus(
  state: ScanMachineState,
  focus: ScanFocus,
  extra: Omit<ScanMachineResult, 'state' | 'focus'> = {},
): ScanMachineResult {
  return { state, focus, ...extra };
}

export function createScanState(lines: PickLineView[]): ScanMachineState {
  const remaining = pendingLines(lines);
  return {
    phase: remaining.length ? 'NEED_LOCATION' : 'COMPLETE',
    lockedLocation: null,
    lines,
  };
}

export function syncLines(
  state: ScanMachineState,
  lines: PickLineView[],
): ScanMachineState {
  const remaining = pendingLines(lines);
  if (!remaining.length) {
    return { phase: 'COMPLETE', lockedLocation: null, lines };
  }
  if (
    state.lockedLocation &&
    pendingAtLocation(lines, state.lockedLocation).length > 0
  ) {
    return { phase: 'NEED_SKU', lockedLocation: state.lockedLocation, lines };
  }
  return { phase: 'NEED_LOCATION', lockedLocation: null, lines };
}

/**
 * 仓内扫码枪习惯：先锁库位，再对商品连扫累加（每扫 +1），满量后提交。
 */
export function handleScan(state: ScanMachineState, rawCode: string): ScanMachineResult {
  const code = norm(rawCode);
  if (!code) {
    const focus: ScanFocus = state.phase === 'NEED_SKU' ? 'sku' : 'location';
    return withFocus(state, focus);
  }

  if (state.phase === 'COMPLETE' || pendingLines(state.lines).length === 0) {
    const classified = classify(code, { ...state, phase: 'COMPLETE' });
    if (classified.kind === 'COMPLETED_SKU' || classified.kind === 'PENDING_SKU') {
      return withFocus(
        { ...state, phase: 'COMPLETE', lockedLocation: null },
        'sku',
        {
          toast: { level: 'warn', message: PDA_MSG.DUPLICATE },
          fieldError: { field: 'sku', message: PDA_MSG.DUPLICATE },
        },
      );
    }
    return withFocus(
      { ...state, phase: 'COMPLETE', lockedLocation: null },
      'location',
      {
        toast: { level: 'info', message: PDA_MSG.ORDER_DONE },
      },
    );
  }

  const classified = classify(code, state);
  const expectedLoc = state.lockedLocation ?? nextLocation(state.lines);

  if (state.phase === 'NEED_LOCATION') {
    if (classified.kind === 'OTHER_LOCATION' || classified.kind === 'CURRENT_LOCATION') {
      const loc =
        classified.kind === 'CURRENT_LOCATION'
          ? state.lockedLocation!
          : classified.locationCode;
      const pendingHere = pendingAtLocation(state.lines, loc);
      if (!pendingHere.length) {
        const known = state.lines.some((l) => l.locationCode === loc);
        if (!known) {
          return withFocus(state, 'location', {
            toast: { level: 'error', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
            fieldError: { field: 'location', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
          });
        }
        return withFocus(state, 'location', {
          toast: { level: 'warn', message: PDA_MSG.DUPLICATE },
          fieldError: { field: 'location', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
        });
      }
      return withFocus(
        { ...state, phase: 'NEED_SKU', lockedLocation: loc },
        'sku',
        { toast: { level: 'success', message: `已锁定库位 ${loc}` } },
      );
    }

    if (
      classified.kind === 'PENDING_SKU' ||
      classified.kind === 'COMPLETED_SKU' ||
      classified.kind === 'UNKNOWN'
    ) {
      const isSku =
        classified.kind === 'PENDING_SKU' || classified.kind === 'COMPLETED_SKU';
      if (isSku || !looksLikeLocationCode(code)) {
        return withFocus(state, 'location', {
          toast: { level: 'warn', message: PDA_MSG.NEED_LOCATION },
          fieldError: { field: 'location', message: PDA_MSG.NEED_LOCATION },
        });
      }
      return withFocus(state, 'location', {
        toast: { level: 'error', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
        fieldError: { field: 'location', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
      });
    }
  }

  // NEED_SKU
  if (classified.kind === 'CURRENT_LOCATION') {
    return withFocus(state, 'sku');
  }

  if (classified.kind === 'OTHER_LOCATION') {
    const pendingHere = pendingAtLocation(state.lines, classified.locationCode);
    if (pendingHere.length) {
      return withFocus(
        { ...state, phase: 'NEED_SKU', lockedLocation: classified.locationCode },
        'sku',
        { toast: { level: 'success', message: `已切换库位 ${classified.locationCode}` } },
      );
    }
    return withFocus(state, 'location', {
      toast: { level: 'error', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
      fieldError: { field: 'location', message: PDA_MSG.WRONG_LOCATION(expectedLoc) },
    });
  }

  if (classified.kind === 'COMPLETED_SKU') {
    return withFocus(state, 'sku', {
      toast: { level: 'warn', message: PDA_MSG.DUPLICATE },
      fieldError: { field: 'sku', message: PDA_MSG.DUPLICATE },
    });
  }

  if (classified.kind === 'PENDING_SKU') {
    const line = classified.line;
    if (state.lockedLocation && line.locationCode !== state.lockedLocation) {
      return withFocus(state, 'location', {
        toast: { level: 'error', message: PDA_MSG.NEED_LOCATION },
        fieldError: { field: 'location', message: `该商品在 ${line.locationCode}，请先扫描库位` },
      });
    }

    const nextQty = Math.min(line.qty, line.scannedQty + 1);
    const lines = state.lines.map((l) =>
      l.id === line.id ? { ...l, scannedQty: nextQty } : l,
    );
    const qtyProgress = { taskId: line.id, scanned: nextQty, required: line.qty };

    if (nextQty < line.qty) {
      return withFocus(
        { ...state, lines, phase: 'NEED_SKU', lockedLocation: line.locationCode },
        'sku',
        {
          qtyProgress,
          toast: { level: 'info', message: PDA_MSG.QTY_PROGRESS(nextQty, line.qty) },
        },
      );
    }

    const stillHere = pendingAtLocation(lines, line.locationCode).filter(
      (l) => l.id !== line.id,
    );
    const stillAny = pendingLines(lines).filter((l) => l.id !== line.id);
    const nextPhase: ScanPhase = stillAny.length
      ? stillHere.length
        ? 'NEED_SKU'
        : 'NEED_LOCATION'
      : 'COMPLETE';
    const nextLoc = nextPhase === 'NEED_SKU' ? line.locationCode : null;

    return withFocus(
      { phase: nextPhase, lockedLocation: nextLoc, lines },
      nextPhase === 'NEED_SKU' ? 'sku' : 'location',
      {
        qtyProgress,
        confirm: {
          taskId: line.id,
          locationCode: line.locationCode,
          skuBarcode: code,
          pickedQty: line.qty,
        },
      },
    );
  }

  return withFocus(state, 'sku', {
    toast: { level: 'error', message: PDA_MSG.WRONG_SKU },
    fieldError: { field: 'sku', message: PDA_MSG.WRONG_SKU },
  });
}

export function markLinePicked(state: ScanMachineState, taskId: string): ScanMachineState {
  const lines = state.lines.map((l) =>
    l.id === taskId ? { ...l, status: 'PICKED', scannedQty: l.qty } : l,
  );
  return syncLines(state, lines);
}

export function revertLineScan(state: ScanMachineState, taskId: string): ScanMachineState {
  const lines = state.lines.map((l) =>
    l.id === taskId && l.status !== 'PICKED' ? { ...l, scannedQty: 0 } : l,
  );
  return syncLines(state, lines);
}
