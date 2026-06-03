import { Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { Owner, Sku } from "./api";
import { SKU_STATUS_LABELS } from "./sku-ghs-options";
import { resolveStatusLabel } from "./status-code-resolver";

export function ownerDisplay(sku: Sku, owners: Owner[]) {
  if (sku.owner) return `${sku.owner.code} ${sku.owner.name}`;
  const o = owners.find((x) => x.id === sku.ownerId);
  return o ? `${o.code} ${o.name}` : "—";
}

export function specDisplay(sku: Sku) {
  return sku.spec?.trim() || sku.model?.trim() || sku.dimensions?.trim() || "—";
}

export function categoryPathDisplay(sku: Sku) {
  const parts = [sku.categoryLevel1, sku.categoryLevel2, sku.categoryLevel3].filter((x) => x?.trim());
  return parts.length ? parts.join(" / ") : "—";
}

export function skuListColumns(owners: Owner[]): ColumnsType<Sku> {
  return [
    {
      title: "货主",
      width: 120,
      ellipsis: true,
      align: "center",
      render: (_, r) => ownerDisplay(r, owners),
    },
    {
      title: "货主物料号",
      dataIndex: "materialNo",
      width: 120,
      ellipsis: true,
      align: "center",
    },
    {
      title: "中文品名",
      dataIndex: "nameCn",
      ellipsis: true,
      align: "center",
    },
    {
      title: "英文品名",
      dataIndex: "nameEn",
      width: 120,
      ellipsis: true,
      align: "center",
      render: (v: string | undefined) => v?.trim() || "—",
    },
    {
      title: "规格型号",
      width: 120,
      ellipsis: true,
      align: "center",
      render: (_, r) => specDisplay(r),
    },
    {
      title: "状态",
      width: 72,
      align: "center",
      render: (_, r) => (
        <Tag
          color={
            r.skuStatus === "APPROVED"
              ? "success"
              : r.skuStatus === "SUBMITTED"
                ? "processing"
                : "default"
          }
        >
          {SKU_STATUS_LABELS[r.skuStatus ?? "DRAFT"]}
        </Tag>
      ),
    },
  ];
}

export function brandCategorySkuColumns(owners: Owner[]): ColumnsType<Sku> {
  return productCategorySkuColumns(owners);
}

export function productCategorySkuColumns(owners: Owner[]): ColumnsType<Sku> {
  return [
    {
      title: "货主",
      width: 120,
      ellipsis: true,
      align: "center",
      render: (_, r) => ownerDisplay(r, owners),
    },
    {
      title: "货主物料号",
      dataIndex: "materialNo",
      width: 120,
      ellipsis: true,
      align: "center",
    },
    {
      title: "中文品名",
      dataIndex: "nameCn",
      width: 140,
      ellipsis: true,
      align: "center",
    },
    {
      title: "英文品名",
      dataIndex: "nameEn",
      width: 140,
      ellipsis: true,
      align: "center",
    },
    {
      title: "品牌",
      dataIndex: "brand",
      width: 100,
      ellipsis: true,
      align: "center",
      render: (v: string | undefined) => v?.trim() || "—",
    },
    {
      title: "商品分类",
      width: 140,
      ellipsis: true,
      align: "center",
      render: (_, r) => categoryPathDisplay(r),
    },
    {
      title: "规格型号",
      width: 120,
      ellipsis: true,
      align: "center",
      render: (_, r) => specDisplay(r),
    },
    {
      title: "状态",
      dataIndex: "goodsStatus",
      width: 100,
      ellipsis: true,
      align: "center",
      render: (v: string | undefined) => {
        const t = v?.trim();
        if (!t) return "—";
        return resolveStatusLabel(t);
      },
    },
    {
      title: "是否危险品",
      width: 88,
      align: "center",
      render: (_, r) => (
        <Tag color={r.isDangerousGoods ? "error" : "default"}>
          {r.isDangerousGoods ? "是" : "否"}
        </Tag>
      ),
    },
  ];
}
