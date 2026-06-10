import { Alert } from "antd";
import type { ScanBarcodeResolve } from "./inbound-scan-receive";

export default function InboundScanReceiveHint({
  resolve,
}: {
  resolve: ScanBarcodeResolve | null;
}) {
  if (!resolve) return null;
  return (
    <Alert
      type="info"
      showIcon
      style={{ marginBottom: 12 }}
      message={
        <>
          匹配 {resolve.ownerMaterialNo ?? "明细"} ·{" "}
          {resolve.matchType === "PACK_LEVEL"
            ? `包装 ${resolve.unitCode}（1${resolve.qtyUnitLabel}=${resolve.eaRatio} EA）`
            : resolve.matchType === "PALLET_LABEL"
              ? "系统托盘码"
              : "单品 EA"}
        </>
      }
    />
  );
}
