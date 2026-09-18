import { PDA_MSG } from './pda-messages';
import {
  handleScan,
  pendingLines,
  type ScanFocus,
  type ScanMachineResult,
  type ScanMachineState,
} from './pick-scan-machine';

const DONE_STATUSES = new Set(['PICKED', 'VERIFIED', 'COMPLETED']);

export function isPickComplete(
  machine: ScanMachineState,
  orderStatus?: string | null,
): boolean {
  return (
    (orderStatus != null && DONE_STATUSES.has(orderStatus)) ||
    machine.phase === 'COMPLETE' ||
    pendingLines(machine.lines).length === 0
  );
}

function duplicateResult(machine: ScanMachineState): ScanMachineResult {
  return {
    state: { ...machine, phase: 'COMPLETE', lockedLocation: null },
    focus: 'sku',
    toast: { level: 'warn', message: PDA_MSG.DUPLICATE },
    fieldError: { field: 'sku', message: PDA_MSG.DUPLICATE },
  };
}

/**
 * Page-level scan commit: COMPLETE / 单据已拣完 时任何条码都给重复扫提示，
 * 不依赖机内条码是否还对得上（服务端回写后 skuBarcodes 可能为空）。
 */
export function commitPickScan(
  rawCode: string,
  machine: ScanMachineState,
  orderStatus?: string | null,
): ScanMachineResult {
  const code = rawCode.trim();
  const focus: ScanFocus = machine.phase === 'NEED_SKU' ? 'sku' : 'location';
  if (!code) return { state: machine, focus };

  if (isPickComplete(machine, orderStatus)) {
    return duplicateResult(machine);
  }
  return handleScan(machine, code);
}

export function emitScanToast(
  toast: ScanMachineResult['toast'] | undefined,
  feedback: {
    success: (text: string) => void;
    warn: (text: string) => void;
    error: (text: string) => void;
    info: (text: string) => void;
  },
): void {
  if (!toast) return;
  const fn = feedback[toast.level === 'warn' ? 'warn' : toast.level];
  fn(toast.message);
}

function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable === true;
}

/** 焦点不在扫描框时（完成面板按钮抢焦点），拦截扫码枪楔入的按键 */
export function createScanWedgeBuffer(onCommit: (code: string) => void) {
  let buffer = '';
  let lastTs = 0;
  return (e: KeyboardEvent) => {
    if (isTextEntryTarget(e.target)) return;
    const now = Date.now();
    if (now - lastTs > 80) buffer = '';
    lastTs = now;
    if (e.key === 'Enter') {
      if (buffer) {
        e.preventDefault();
        e.stopPropagation();
        const code = buffer;
        buffer = '';
        onCommit(code);
      }
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
      buffer += e.key;
    }
  };
}
