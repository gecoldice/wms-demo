import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Input,
  Progress,
  Space,
  Tag,
  Typography,
} from 'antd';
import type { InputRef } from 'antd';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmButton, ShipButton } from '../../components/ActionIconButtons';
import { useAuth } from '../../auth/AuthContext';
import { masterApi } from '../master/api';
import {
  outboundApi,
  type OutboundOrder,
} from '../outbound/api';
import { HttpError } from '../../http/retry-fetch';
import PdaRouteNav from './PdaRouteNav';
import {
  enqueuePickWrite,
  isNetworkError,
  startPdaOfflineSync,
} from './pda-offline';
import {
  PDA_MSG,
  pdaFeedback,
  normalizeClaimMessage,
  isClaimConflictMessage,
  isDuplicatePickMessage,
} from './pdaFeedback';
import { pickOrderSearch, resolvePickWorkTaskIds, toPickLines } from './pick-lines';
import {
  createScanState,
  handleScan,
  markLinePicked,
  nextLocation,
  pendingAtLocation,
  pendingLines,
  revertLineScan,
  syncLines,
  type ScanFocus,
  type ScanMachineState,
} from './pick-scan-machine';
import './pda-pick.css';

const PICKABLE = new Set(['PICK_PENDING', 'SHORTAGE', 'PICKING']);

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export default function PdaPickPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const orderIdParam = searchParams.get('orderId') ?? '';
  const [orders, setOrders] = useState<OutboundOrder[]>([]);
  const [order, setOrder] = useState<OutboundOrder | null>(null);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderLoading, setOrderLoading] = useState(false);
  const [enteringId, setEnteringId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [fieldError, setFieldError] = useState<{ field: ScanFocus; message: string } | null>(
    null,
  );
  const [machine, setMachine] = useState<ScanMachineState>(() => createScanState([]));
  const scanRef = useRef<InputRef>(null);
  const loadGen = useRef(0);
  const machineRef = useRef(machine);
  const orderRef = useRef(order);
  const confirmedTaskIds = useRef(new Set<string>());
  machineRef.current = machine;
  orderRef.current = order;

  useEffect(() => {
    startPdaOfflineSync();
  }, []);

  const focusScan = useCallback((field: ScanFocus) => {
    requestAnimationFrame(() => {
      scanRef.current?.focus({ preventScroll: true });
      scanRef.current?.select?.();
    });
    void field;
  }, []);

  const loadList = useCallback(async () => {
    setListLoading(true);
    setListError(null);
    try {
      const owners = await masterApi.listOwners();
      const ownerId = owners.data[0]?.id;
      const res = ownerId
        ? await outboundApi.listOrders(ownerId)
        : await outboundApi.listOrders();
      setOrders(res.data.filter((x) => PICKABLE.has(x.status)));
    } catch (e) {
      setListError(errText(e));
      pdaFeedback.error(errText(e));
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!orderIdParam) void loadList();
  }, [orderIdParam, loadList]);

  const applyOrder = useCallback((next: OutboundOrder, keepScanned = true) => {
    setOrder(next);
    setMachine((prev) => {
      const scanned: Record<string, number> = {};
      if (keepScanned) {
        for (const line of prev.lines) {
          if (line.scannedQty > 0 && line.status !== 'PICKED') {
            scanned[line.id] = line.scannedQty;
          }
        }
      }
      const lines = toPickLines(next, scanned);
      const nextState = !prev.lines.length ? createScanState(lines) : syncLines(prev, lines);
      machineRef.current = nextState;
      return nextState;
    });
  }, []);

  const loadOrder = useCallback(
    async (id: string) => {
      const gen = ++loadGen.current;
      setOrderLoading(true);
      setOrderError(null);
      try {
        const res = await outboundApi.getOrder(id);
        if (gen !== loadGen.current) return;
        applyOrder(res.data, true);
      } catch (e) {
        if (gen !== loadGen.current) return;
        const text = errText(e);
        setOrderError(text);
        setOrder(null);
        pdaFeedback.error(PDA_MSG.LOAD_FAILED);
      } finally {
        if (gen === loadGen.current) setOrderLoading(false);
      }
    },
    [applyOrder],
  );

  useEffect(() => {
    if (!orderIdParam) {
      loadGen.current += 1;
      setOrder(null);
      setOrderError(null);
      setEnteringId(null);
      setMachine(createScanState([]));
      return;
    }
    void loadOrder(orderIdParam);
  }, [orderIdParam, loadOrder]);

  useEffect(() => {
    const onOnline = () => {
      if (orderIdParam) void loadOrder(orderIdParam);
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [loadOrder, orderIdParam]);

  const enterOrder = useCallback(
    (id: string) => {
      setEnteringId(id);
      setOrderError(null);
      setSearchParams(pickOrderSearch(id), { replace: true });
    },
    [setSearchParams],
  );

  const backToList = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const claimIfNeeded = useCallback(
    async (current: OutboundOrder) => {
      const operatorId = user?.id;
      if (!operatorId) return;
      if (!PICKABLE.has(current.status)) return;
      if (current.lockedBy && current.lockedBy !== operatorId) {
        pdaFeedback.warn(PDA_MSG.CLAIMED);
        throw new Error(PDA_MSG.CLAIMED);
      }
      if (current.lockedBy === operatorId) return;
      const workTaskIds = resolvePickWorkTaskIds(current);
      if (!workTaskIds.length) return;
      try {
        let claimed = 0;
        let lastErr: unknown;
        for (const workTaskId of workTaskIds) {
          try {
            await outboundApi.claimWorkTask(workTaskId, operatorId);
            claimed += 1;
          } catch (e) {
            lastErr = e;
            const text = errText(e);
            if (isClaimConflictMessage(text)) throw e;
            const status = e instanceof HttpError ? e.status : 0;
            if (claimed === 0 && (status === 403 || status === 409)) throw e;
            if (status === 404) continue;
            if (claimed > 0 && (status === 403 || status === 409)) continue;
            throw e;
          }
        }
        if (!claimed && lastErr) throw lastErr;
        const res = await outboundApi.getOrder(current.id);
        applyOrder(res.data, true);
      } catch (e) {
        const text = normalizeClaimMessage(errText(e));
        pdaFeedback.warn(text);
        throw new Error(text);
      }
    },
    [applyOrder, user?.id],
  );

  useEffect(() => {
    confirmedTaskIds.current = new Set();
  }, [order?.id]);

  useEffect(() => {
    if (!order || !orderIdParam) return;
    void claimIfNeeded(order).catch(() => {
      /* 提示已发，停留在本单便于重试 */
    });
    // 仅在进入单据后认领一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id, orderIdParam, user?.id]);

  useEffect(() => {
    if (!orderLoading && (order || orderError)) {
      focusScan(machine.phase === 'NEED_SKU' ? 'sku' : 'location');
    }
  }, [orderLoading, order, orderError, machine.phase, focusScan]);

  const submitConfirm = useCallback(
    async (
      current: OutboundOrder,
      confirm: {
        taskId: string;
        locationCode: string;
        skuBarcode: string;
        pickedQty: number;
      },
    ) => {
      const alreadyPicked =
        current.pickTasks?.find((t) => t.id === confirm.taskId)?.status === 'PICKED' ||
        confirmedTaskIds.current.has(confirm.taskId);
      if (alreadyPicked) {
        const next = markLinePicked(machineRef.current, confirm.taskId);
        machineRef.current = next;
        setMachine(next);
        pdaFeedback.warn(PDA_MSG.DUPLICATE);
        setFieldError({ field: 'sku', message: PDA_MSG.DUPLICATE });
        focusScan('sku');
        return;
      }
      confirmedTaskIds.current.add(confirm.taskId);
      const idempotencyKey = `pda-pick-${current.id}-${confirm.taskId}`;
      const body = {
        pickTaskId: confirm.taskId,
        locationCode: confirm.locationCode,
        skuBarcode: confirm.skuBarcode,
        pickedQty: confirm.pickedQty,
        idempotencyKey,
        operatorId: user?.id,
      };
      const path = `/outbound-orders/${current.id}/scan-pick`;
      setSubmitting(true);
      try {
        const res = await outboundApi.scanPick(current.id, body);
        applyOrder(res.data, true);
        setMachine((prev) => {
          const next = markLinePicked(prev, confirm.taskId);
          machineRef.current = next;
          return next;
        });
        pdaFeedback.success(PDA_MSG.PICK_OK);
        const next = toPickLines(res.data);
        const sameLoc = pendingAtLocation(next, confirm.locationCode);
        focusScan(sameLoc.length ? 'sku' : 'location');
      } catch (e) {
        if (isNetworkError(e)) {
          await enqueuePickWrite({
            kind: 'scan-pick',
            path,
            body,
            idempotencyKey,
          });
          setMachine((prev) => {
            const next = markLinePicked(prev, confirm.taskId);
            machineRef.current = next;
            return next;
          });
          focusScan('sku');
          return;
        }
        const raw = errText(e);
        const claimConflict =
          isClaimConflictMessage(raw) ||
          (e instanceof HttpError &&
            (e.status === 409 || e.status === 403) &&
            /他人|领取|占用/.test(raw));
        if (claimConflict) {
          confirmedTaskIds.current.delete(confirm.taskId);
          setMachine((prev) => {
            const next = revertLineScan(prev, confirm.taskId);
            machineRef.current = next;
            return next;
          });
          pdaFeedback.warn(PDA_MSG.CLAIMED);
        } else if (isDuplicatePickMessage(raw)) {
          confirmedTaskIds.current.add(confirm.taskId);
          setMachine((prev) => {
            const next = markLinePicked(prev, confirm.taskId);
            machineRef.current = next;
            return next;
          });
          pdaFeedback.warn(PDA_MSG.DUPLICATE);
          setFieldError({ field: 'sku', message: PDA_MSG.DUPLICATE });
          focusScan('sku');
        } else {
          confirmedTaskIds.current.delete(confirm.taskId);
          setMachine((prev) => {
            const next = revertLineScan(prev, confirm.taskId);
            machineRef.current = next;
            return next;
          });
          pdaFeedback.error(raw);
        }
      } finally {
        setSubmitting(false);
      }
    },
    [applyOrder, focusScan, user?.id],
  );

  const onScanCommit = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      setScanInput('');
      const current = orderRef.current;
      if (!code || !current) return;
      setFieldError(null);
      const result = handleScan(machineRef.current, code);
      machineRef.current = result.state;
      setMachine(result.state);
      if (result.fieldError) setFieldError(result.fieldError);
      if (result.toast) {
        const fn = pdaFeedback[result.toast.level === 'warn' ? 'warn' : result.toast.level];
        fn(result.toast.message);
      }
      focusScan(result.focus);
      if (result.confirm) {
        await submitConfirm(current, result.confirm);
      }
    },
    [focusScan, submitConfirm],
  );

  const lines = machine.lines;
  const remaining = pendingLines(lines);
  const expectedLoc = machine.lockedLocation ?? nextLocation(lines);
  const activeLines = machine.lockedLocation
    ? lines.filter((l) => l.locationCode === machine.lockedLocation)
    : remaining.slice(0, 3);

  const claimedByOther = useMemo(() => {
    if (!order?.lockedBy || !user?.id) return false;
    return order.lockedBy !== user.id && PICKABLE.has(order.status);
  }, [order, user?.id]);

  async function confirmShip() {
    if (!order) return;
    setSubmitting(true);
    try {
      await outboundApi.confirmShip(order.id, user?.id);
      pdaFeedback.success('PDA 确认发货完成，库存已扣减');
      await loadOrder(order.id);
    } catch (e) {
      pdaFeedback.error(errText(e));
    } finally {
      setSubmitting(false);
    }
  }

  if (!orderIdParam) {
    return (
      <Card
        className="pda-pick-page"
        title="PDA 扫码拣货"
        extra={
          <Space>
            <Link to="/outbound">出库单</Link>
            <Button size="small" loading={listLoading} onClick={() => void loadList()}>
              刷新
            </Button>
          </Space>
        }
        loading={listLoading && !orders.length}
      >
        {listError ? (
          <Alert
            type="error"
            showIcon
            message="任务列表加载失败"
            description={listError}
            action={
              <Button type="primary" onClick={() => void loadList()}>
                重试
              </Button>
            }
            style={{ marginBottom: 12 }}
          />
        ) : null}
        {!orders.length && !listLoading ? (
          <Typography.Text type="secondary">暂无待拣货出库单</Typography.Text>
        ) : (
          <div className="pda-pick-list">
            {orders.map((o) => {
              const taken = Boolean(o.lockedBy && user?.id && o.lockedBy !== user.id);
              return (
                <button
                  type="button"
                  key={o.id}
                  className="pda-pick-card"
                  data-testid="pda-pick-task-card"
                  data-order-id={o.id}
                  disabled={enteringId === o.id}
                  onClick={() => enterOrder(o.id)}
                >
                  <div className="pda-pick-card-main">
                    <div className="pda-pick-card-title">{o.orderNo}</div>
                    <div className="pda-pick-card-meta">
                      {o.customerOrderNo ?? '-'} · {o.status}
                      {taken ? (
                        <Tag color="orange" style={{ marginLeft: 8 }}>
                          {PDA_MSG.CLAIMED}
                        </Tag>
                      ) : null}
                    </div>
                  </div>
                  <span className="pda-pick-card-action">
                    {enteringId === o.id ? '进入中…' : '进入拣货'}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Card>
    );
  }

  return (
    <Card
      className="pda-pick-page"
      title="PDA 扫码拣货"
      extra={
        <Space>
          <Button onClick={backToList}>返回列表</Button>
          <Link to="/outbound">出库单</Link>
        </Space>
      }
      loading={orderLoading && !order}
    >
      {orderError ? (
        <Alert
          type="error"
          showIcon
          message={PDA_MSG.LOAD_FAILED}
          description={orderError}
          action={
            <Space>
              <Button type="primary" onClick={() => void loadOrder(orderIdParam)}>
                重试
              </Button>
              <Button onClick={backToList}>返回列表</Button>
            </Space>
          }
        />
      ) : null}

      {claimedByOther ? (
        <Alert
          type="warning"
          showIcon
          message={PDA_MSG.CLAIMED}
          style={{ marginBottom: 12 }}
        />
      ) : null}

      {order ? (
        <>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            单号: <Tag>{order.orderNo}</Tag>
            客户订单: {order.customerOrderNo ?? '-'} · 状态: {order.status}
          </Typography.Paragraph>

          <PdaRouteNav lines={lines} lockedLocation={machine.lockedLocation} />

          {remaining.length > 0 || machine.phase !== 'COMPLETE' ? (
            <div className="pda-scan-panel">
              <Typography.Text strong>
                {machine.phase === 'NEED_LOCATION'
                  ? `请扫描库位${expectedLoc ? `（建议 ${expectedLoc}）` : ''}`
                  : machine.lockedLocation
                    ? `库位 ${machine.lockedLocation} · 请扫描商品`
                    : '请扫描商品'}
              </Typography.Text>
              <Input
                ref={scanRef}
                size="large"
                className="pda-scan-input"
                data-testid="pda-scan-input"
                data-scan-phase={machine.phase}
                value={scanInput}
                disabled={claimedByOther || submitting}
                placeholder={
                  machine.phase === 'NEED_LOCATION' ? '扫描库位条码后回车' : '扫描商品条码后回车'
                }
                status={fieldError ? 'error' : undefined}
                onChange={(e) => setScanInput(e.target.value)}
                onPressEnter={() => void onScanCommit(scanInput)}
                autoFocus
                allowClear
              />
              {fieldError ? (
                <div className="pda-field-error" data-field={fieldError.field}>
                  {fieldError.message}
                </div>
              ) : (
                <Typography.Text type="secondary" className="pda-scan-hint">
                  {machine.phase === 'NEED_LOCATION'
                    ? '未锁定库位时扫描商品会提示请先扫描库位'
                    : '同库位待拣时保持商品框；每扫 +1，满量后提交'}
                </Typography.Text>
              )}
            </div>
          ) : (
            <div className="pda-scan-panel">
              <Typography.Text type="success">{PDA_MSG.ALL_DONE}</Typography.Text>
              <Input
                ref={scanRef}
                size="large"
                className="pda-scan-input"
                data-testid="pda-scan-input"
                data-scan-phase={machine.phase}
                value={scanInput}
                placeholder="本单已拣完，重复扫描将提示"
                onChange={(e) => setScanInput(e.target.value)}
                onPressEnter={() => void onScanCommit(scanInput)}
              />
              {fieldError ? (
                <div className="pda-field-error">{fieldError.message}</div>
              ) : null}
            </div>
          )}

          <div className="pda-line-list">
            {(machine.lockedLocation ? activeLines : lines).map((line) => {
              const scanned = line.status === 'PICKED' ? line.qty : line.scannedQty;
              const percent = line.qty > 0 ? Math.round((scanned / line.qty) * 100) : 0;
              return (
                <div key={line.id} className="pda-line-row">
                  <div>
                    <Tag>{line.locationCode || '无库位'}</Tag>
                    <span>{line.skuName ?? line.skuBarcodes[0] ?? line.id.slice(0, 8)}</span>
                  </div>
                  <div className="pda-line-qty">
                    {PDA_MSG.QTY_PROGRESS(scanned, line.qty)}
                    <Progress
                      percent={percent}
                      size="small"
                      status={line.status === 'PICKED' ? 'success' : 'active'}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {order.status === 'PICKED' || remaining.length === 0 ? (
            <Space direction="vertical" style={{ width: '100%', marginTop: 12 }}>
              <Typography.Text type="success">{PDA_MSG.ALL_DONE}</Typography.Text>
              {user && !order.pickTasks?.some((t) => t.operatorId && t.operatorId === user.id) ? (
                <ConfirmButton
                  title="一键复核全部（须非拣货人）"
                  loading={submitting}
                  onClick={async () => {
                    const picked = order.pickTasks?.filter((t) => t.status === 'PICKED') ?? [];
                    const verified = new Set(order.verifyRecords?.map((v) => v.pickTaskId));
                    const todo = picked.filter((t) => !verified.has(t.id));
                    if (!todo.length) {
                      pdaFeedback.info('已全部复核');
                      return;
                    }
                    setSubmitting(true);
                    try {
                      await outboundApi.verify(
                        order.id,
                        todo.map((t) => ({
                          pickTaskId: t.id,
                          verifiedQty: Number(t.qty),
                          idempotencyKey: `verify-${t.id}`,
                        })),
                        user.id,
                      );
                      pdaFeedback.success('复核完成');
                      await loadOrder(order.id);
                    } catch (e) {
                      pdaFeedback.error(errText(e));
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                />
              ) : (
                <Typography.Text type="secondary">
                  拣货与复核须为不同人员，请更换复核账号
                </Typography.Text>
              )}
              <ShipButton
                title="PDA 确认发货（扣库存）"
                loading={submitting}
                onClick={() => void confirmShip()}
              />
            </Space>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}
