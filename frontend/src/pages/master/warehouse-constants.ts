export type WarehouseNavLevel = "region" | "warehouse" | "compartment" | "zone" | "location" | "berth";

export const WAREHOUSE_LEVEL_LABELS: Record<WarehouseNavLevel, string> = {
  region: "仓库大区",
  warehouse: "仓库",
  compartment: "仓间",
  zone: "库区",
  location: "库位",
  berth: "泊位",
};

export const WAREHOUSE_DETAIL_TITLES: Record<WarehouseNavLevel, string> = {
  region: "仓库大区信息",
  warehouse: "仓库信息",
  compartment: "仓间信息",
  zone: "库区信息",
  location: "库位信息",
  berth: "泊位信息",
};

export const ZONE_TYPES = [
  "收货区",
  "发货区",
  "存储区",
  "拣货区",
  "不良品区",
  "耗材区",
  "待检区",
  "分装区",
  "停车区",
];

export const WAREHOUSE_TYPES = [
  "甲类",
  "甲类34",
  "乙类",
  "丙1类DG",
  "丙1类NDG",
  "丁类",
  "戊类",
] as const;

const CODE_COLUMN: Record<WarehouseNavLevel, string> = {
  region: "仓库大区编码",
  warehouse: "仓库编码",
  compartment: "仓间编码",
  zone: "库区编码",
  location: "库位编码",
  berth: "泊位编码",
};

const NAME_COLUMN: Record<WarehouseNavLevel, string> = {
  region: "仓库大区名称",
  warehouse: "仓库名称",
  compartment: "仓间名称",
  zone: "库区名称",
  location: "库位名称",
  berth: "泊位名称",
};

export function warehouseDetailColumns(level: WarehouseNavLevel) {
  if (level === "zone") {
    return [
      { title: "库区类型", dataIndex: "zoneType", width: 120, ellipsis: true },
      { title: "库位数量", dataIndex: "locationCount", width: 90, ellipsis: true },
      { title: "备注", dataIndex: "remark", width: 120, ellipsis: true },
      { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
      { title: "创建人ID", dataIndex: "createdById", width: 100, ellipsis: true },
      { title: "创建时间", dataIndex: "createdAt", width: 160, ellipsis: true },
      { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
      { title: "修改人ID", dataIndex: "updatedById", width: 100, ellipsis: true },
      { title: "修改时间", dataIndex: "updatedAt", width: 160, ellipsis: true },
    ];
  }
  if (level === "location") {
    return [
      { title: "库位编码", dataIndex: "code", width: 160, ellipsis: true },
      { title: "库位", dataIndex: "locationShort", width: 140, ellipsis: true },
      {
        title: "状态",
        dataIndex: "locationStatus",
        width: 80,
        ellipsis: true,
      },
      { title: "备注", dataIndex: "remark", width: 120, ellipsis: true },
      { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
      { title: "创建人ID", dataIndex: "createdById", width: 100, ellipsis: true },
      { title: "创建时间", dataIndex: "createdAt", width: 160, ellipsis: true },
      { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
      { title: "修改人ID", dataIndex: "updatedById", width: 100, ellipsis: true },
      { title: "修改时间", dataIndex: "updatedAt", width: 160, ellipsis: true },
    ];
  }
  if (level === "compartment") {
    return [
      { title: CODE_COLUMN[level], dataIndex: "code", width: 120, ellipsis: true },
      { title: NAME_COLUMN[level], dataIndex: "name", width: 120, ellipsis: true },
      { title: "仓库类型", dataIndex: "warehouseType", width: 100, ellipsis: true },
      { title: "面积(㎡)", dataIndex: "areaSqm", width: 90, ellipsis: true },
      { title: "托位", dataIndex: "totalPallets", width: 70, ellipsis: true },
      { title: "可用面积(㎡)", dataIndex: "availableAreaSqm", width: 110, ellipsis: true },
      { title: "可用托位", dataIndex: "availablePallets", width: 90, ellipsis: true },
      { title: "备注", dataIndex: "remark", width: 100, ellipsis: true },
      { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
      { title: "创建时间", dataIndex: "createdAt", width: 160, ellipsis: true },
      { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
      { title: "修改时间", dataIndex: "updatedAt", width: 160, ellipsis: true },
    ];
  }
  return [
    { title: CODE_COLUMN[level], dataIndex: "code", width: 140, ellipsis: true },
    { title: NAME_COLUMN[level], dataIndex: "name", width: 140, ellipsis: true },
    { title: "备注", dataIndex: "remark", width: 120, ellipsis: true },
    { title: "创建人", dataIndex: "createdBy", width: 90, ellipsis: true },
    { title: "创建人ID", dataIndex: "createdById", width: 100, ellipsis: true },
    { title: "创建时间", dataIndex: "createdAt", width: 160, ellipsis: true },
    { title: "修改人", dataIndex: "updatedBy", width: 90, ellipsis: true },
    { title: "修改人ID", dataIndex: "updatedById", width: 100, ellipsis: true },
    { title: "修改时间", dataIndex: "updatedAt", width: 160, ellipsis: true },
  ];
}
