import {
  AppstoreOutlined,
  AuditOutlined,
  BarChartOutlined,
  BlockOutlined,
  CalendarOutlined,
  ClusterOutlined,
  ContainerOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DollarOutlined,
  EditOutlined,
  EnvironmentOutlined,
  ExportOutlined,
  FileTextOutlined,
  FundOutlined,
  IdcardOutlined,
  ImportOutlined,
  InboxOutlined,
  LineChartOutlined,
  LockOutlined,
  MobileOutlined,
  RadarChartOutlined,
  SafetyOutlined,
  SearchOutlined,
  SettingOutlined,
  ShopOutlined,
  ShoppingCartOutlined,
  SwapOutlined,
  TagsOutlined,
  TeamOutlined,
  ToolOutlined,
  UploadOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { ReactNode } from "react";

/** 叶子菜单：可点击跳转 */
export interface NavLeaf {
  key: string;
  label: string;
  path: string;
  icon: ReactNode;
  /** 所需权限码；无则登录即可见 */
  permission?: string;
}

/** 分组菜单：仅展开，不跳转 */
export interface NavGroup {
  key: string;
  label: string;
  icon: ReactNode;
  children: NavItem[];
}

export type NavItem = NavLeaf | NavGroup;

export function isNavGroup(item: NavItem): item is NavGroup {
  return "children" in item;
}

function leaf(label: string, path: string, icon: ReactNode, permission?: string): NavLeaf {
  return { key: path, label, path, icon, permission };
}

function group(key: string, label: string, icon: ReactNode, children: NavItem[]): NavGroup {
  return { key, label, icon, children };
}

/** 完整目录树，参照《目录优化.md》；未实现页面使用占位路由 */
export const navTree: NavItem[] = [
  group("system", "系统管理", <SettingOutlined />, [
    leaf("用户管理", "/system/users", <TeamOutlined />, "system.user.view"),
    leaf("角色管理", "/system/roles", <SafetyOutlined />, "system.role.view"),
    leaf("审批流配置", "/system/workflows", <AuditOutlined />, "workflow.config.view"),
    leaf("审批待办", "/system/tasks", <FileTextOutlined />, "workflow.task.view"),
  ]),
  group("profile", "个人中心", <UserOutlined />, [
    group("profile-settings", "设置", <SettingOutlined />, [
      leaf("基本信息", "/profile/settings/basic", <IdcardOutlined />),
      leaf("修改密码", "/profile/settings/password", <LockOutlined />),
      leaf("系统设置", "/profile/settings/system", <SettingOutlined />),
      leaf("系统日志", "/profile/settings/logs", <FileTextOutlined />, "system.audit.view"),
    ]),
    group("profile-self", "本人", <UserOutlined />, [
      leaf("本人信息", "/profile/self", <IdcardOutlined />),
    ]),
  ]),
  group("warehouse", "仓配一体化", <ClusterOutlined />, [
    group("warehouse-tower", "作战室", <RadarChartOutlined />, [
      leaf("运营", "/warehouse/tower/ops", <LineChartOutlined />),
      leaf("人事", "/warehouse/tower/hr", <TeamOutlined />),
      leaf("安全", "/warehouse/tower/safety", <SafetyOutlined />),
    ]),
    group("warehouse-ops", "仓储运营", <InboxOutlined />, [
      leaf("预约", "/warehouse/ops/appointment", <CalendarOutlined />, "appointment.view"),
      group("inbound-group", "入库", <ImportOutlined />, [
        leaf("入库单", "/inbound", <ImportOutlined />, "inbound.order.view"),
        leaf("上架任务", "/putaway", <UploadOutlined />, "inbound.putaway.execute"),
        leaf("PDA收货", "/pda/receive", <MobileOutlined />, "inbound.receive.execute"),
        leaf("PDA拣货", "/pda/pick", <MobileOutlined />, "outbound.pick.execute"),
      ]),
      leaf("出库", "/outbound", <ExportOutlined />, "outbound.order.view"),
      group("inventory-group", "库存", <SearchOutlined />, [
        leaf("实时库存", "/inventory/query", <SearchOutlined />, "inventory.view"),
        leaf("库存账本", "/inventory/transactions", <SwapOutlined />, "inventory.view"),
        leaf("库存异常", "/inventory/exceptions", <AuditOutlined />, "inbound.exception.create"),
        leaf("冻结/解冻", "/inventory/freeze", <LockOutlined />, "inventory.freeze"),
        leaf("盘点调账", "/inventory/adjust", <EditOutlined />, "inventory.adjust"),
        leaf("货权转移", "/inventory/title-transfer", <SwapOutlined />, "inventory.adjust"),
        leaf("盘点作业", "/stocktake", <AuditOutlined />, "stocktake.execute"),
      ]),
    ]),
    leaf("费用账单", "/warehouse/billing", <DollarOutlined />),
  ]),
  group("warehouse-procurement", "市场采购", <ShoppingCartOutlined />, [
    leaf("服务报价", "/warehouse/procurement/service-quote", <TagsOutlined />),
    leaf("供应商", "/warehouse/procurement/suppliers", <ShopOutlined />),
    leaf("物料分类", "/warehouse/procurement/material-categories", <BlockOutlined />),
    leaf("物料库", "/warehouse/procurement/materials", <ContainerOutlined />),
    leaf("物料入库", "/warehouse/procurement/material-receipts", <ImportOutlined />),
    leaf("物料需求单", "/warehouse/procurement/material-requests", <FileTextOutlined />),
    leaf("材料领用审批", "/warehouse/procurement/material-approvals", <AuditOutlined />),
  ]),
  group("sales", "销售中心", <ShopOutlined />, [
    leaf("作战室", "/sales/tower", <DashboardOutlined />),
    group("sales-mgmt", "销售管理", <FundOutlined />, [
      leaf("销售看板", "/sales/dashboard", <BarChartOutlined />),
      leaf("客户", "/sales/customers", <TeamOutlined />),
    ]),
  ]),
  group("master-data", "基础数据", <DatabaseOutlined />, [
    group("master-basic", "基础", <BlockOutlined />, [
      leaf("SKU", "/master/skus", <ContainerOutlined />, "master.sku.view"),
      leaf("仓库", "/master/locations", <EnvironmentOutlined />, "warehouse.layout.view"),
    ]),
    group("master-config", "配置", <ToolOutlined />, [
      leaf("单位配置", "/master/config/units", <AppstoreOutlined />),
      leaf("商品分类", "/master/config/categories", <BlockOutlined />),
      leaf("状态规格", "/master/config/status", <AuditOutlined />),
      leaf("条码规则", "/master/config/barcode-rules", <TagsOutlined />),
    ]),
  ]),
];

/** 已实现真实页面的路由（其余叶子菜单走占位页） */
export const implementedPaths = new Set([
  "/system/users",
  "/system/roles",
  "/system/workflows",
  "/system/tasks",
  "/profile/settings/logs",
  "/warehouse/procurement/service-quote",
  "/warehouse/procurement/suppliers",
  "/warehouse/procurement/material-categories",
  "/warehouse/procurement/materials",
  "/warehouse/procurement/material-receipts",
  "/warehouse/procurement/material-requests",
  "/warehouse/procurement/material-approvals",
  "/warehouse/billing",
  "/sales/customers",
  "/master/partners",
  "/master/skus",
  "/master/locations",
  "/master/config/units",
  "/master/config/categories",
  "/master/config/status",
  "/master/config/barcode-rules",
  "/profile/settings/system",
  "/inventory/query",
  "/inventory/adjust",
  "/inventory/title-transfer",
  "/inventory/transactions",
  "/inventory/exceptions",
  "/inventory/freeze",
  "/inbound",
  "/putaway",
  "/warehouse/ops/appointment",
  "/outbound",
  "/stocktake",
  "/pda/receive",
  "/pda/pick",
]);

export function filterNavTree(
  items: NavItem[],
  can: (permission: string) => boolean,
): NavItem[] {
  const result: NavItem[] = [];
  for (const item of items) {
    if (isNavGroup(item)) {
      const children = filterNavTree(item.children, can);
      if (children.length) result.push({ ...item, children });
    } else if (!item.permission || can(item.permission)) {
      result.push(item);
    }
  }
  return result;
}

export function collectLeaves(items: NavItem[], out: NavLeaf[] = []): NavLeaf[] {
  for (const item of items) {
    if (isNavGroup(item)) collectLeaves(item.children, out);
    else out.push(item);
  }
  return out;
}

export function resolveSelectedKey(pathname: string, tree: NavItem[] = navTree): string {
  const leaves = collectLeaves(tree);
  let best = "";
  for (const leafItem of leaves) {
    if (pathname === leafItem.path || pathname.startsWith(`${leafItem.path}/`)) {
      if (leafItem.path.length > best.length) best = leafItem.path;
    }
  }
  return best || pathname;
}

function findOpenKeysRecursive(
  selectedKey: string,
  items: NavItem[],
  ancestors: string[],
): string[] | null {
  for (const item of items) {
    if (!isNavGroup(item)) {
      if (item.key === selectedKey) return ancestors;
      continue;
    }
    const found = findOpenKeysRecursive(selectedKey, item.children, [...ancestors, item.key]);
    if (found !== null) return found;
  }
  return null;
}

export function findOpenKeys(selectedKey: string, items: NavItem[]): string[] {
  return findOpenKeysRecursive(selectedKey, items, []) ?? [];
}

export const navBrandIcon = <ShopOutlined style={{ fontSize: 22 }} />;

/** @deprecated 扁平列表，仅供兼容 */
export const navRoutes = collectLeaves(navTree);
