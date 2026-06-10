import { useEffect, useState } from "react";
import { inboundApi } from "../pages/inbound/api";

export type ScanBarcodeResolve = {
  lineId: string;
  ownerMaterialNo?: string;
  matchType: "SKU" | "PACK_LEVEL" | "PALLET_LABEL";
  unitCode: string;
  eaRatio: number;
  qtyUnitLabel: string;
};

export function useScanBarcodeResolve(orderId: string | undefined, barcode: string | undefined) {
  const [resolve, setResolve] = useState<ScanBarcodeResolve | null>(null);

  useEffect(() => {
    if (!orderId || !barcode?.trim()) {
      setResolve(null);
      return;
    }
    const code = barcode.trim();
    const timer = window.setTimeout(() => {
      inboundApi
        .resolveScanBarcode(orderId, code)
        .then((r) => setResolve(r.data))
        .catch(() => setResolve(null));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [orderId, barcode]);

  return resolve;
}

export function scanReceiveQtyLabel(resolve: ScanBarcodeResolve | null): string {
  if (resolve && resolve.unitCode !== "EA") {
    return `收货数量（${resolve.qtyUnitLabel}）`;
  }
  return "收货数量（EA）";
}

export function scanReceiveEaPreview(
  resolve: ScanBarcodeResolve | null,
  qty: number | undefined,
): number | undefined {
  if (!resolve || qty == null || qty <= 0) return undefined;
  return qty * resolve.eaRatio;
}

export function formatScanReceiveSuccess(
  packConversion?: { inputQty: number; unitCode: string; eaQty: number },
): string {
  if (packConversion && packConversion.unitCode !== "EA") {
    return `收货成功：${packConversion.inputQty} ${packConversion.unitCode} = ${packConversion.eaQty} EA`;
  }
  return "收货成功";
}
