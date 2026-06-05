/** 异常类型 → 审批流编号映射（WF-01 ~ WF-08） */
export const EXCEPTION_WORKFLOW_MAP: Record<string, string> = {
  NO_PO: 'WF-01',
  PO_CLOSED: 'WF-01',
  PO_NOT_EFFECTIVE: 'WF-01',
  OVER_RECEIVE: 'WF-02',
  SHORT_RECEIVE: 'WF-03',
  LOCATION_FULL: 'WF-04',
  LOCATION_MISMATCH: 'WF-04',
  QC_SKIP: 'WF-03',
};

export function resolveWorkflowCode(exceptionType: string): string | null {
  return EXCEPTION_WORKFLOW_MAP[exceptionType] ?? null;
}
