import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

export interface PermissionDef {
  code: string;
  name: string;
  module: string;
  action: string;
  sortOrder?: number;
}

/** 权限编码表 — 参照《14 权限设置模块.md》§10 */
export const PERMISSION_DEFS: PermissionDef[] = [
  // 系统管理
  { code: '*', name: '超级权限', module: 'system', action: 'all', sortOrder: 0 },
  { code: 'system.user.view', name: '查看用户', module: 'system', action: 'view', sortOrder: 1 },
  { code: 'system.user.config', name: '用户管理', module: 'system', action: 'config', sortOrder: 2 },
  { code: 'system.role.view', name: '查看角色', module: 'system', action: 'view', sortOrder: 3 },
  { code: 'system.role.config', name: '角色管理', module: 'system', action: 'config', sortOrder: 4 },
  { code: 'system.audit.view', name: '操作日志', module: 'system', action: 'view', sortOrder: 5 },
  { code: 'workflow.config.view', name: '查看审批流', module: 'workflow', action: 'view', sortOrder: 1 },
  { code: 'workflow.task.view', name: '审批待办', module: 'workflow', action: 'view', sortOrder: 2 },
  { code: 'workflow.task.approve', name: '审批操作', module: 'workflow', action: 'approve', sortOrder: 3 },

  // 基础数据
  { code: 'warehouse.layout.view', name: '查看布局', module: 'warehouse', action: 'view', sortOrder: 1 },
  { code: 'warehouse.layout.edit', name: '编辑布局', module: 'warehouse', action: 'edit', sortOrder: 2 },
  { code: 'location.import', name: '库位导入', module: 'warehouse', action: 'import', sortOrder: 3 },
  { code: 'location.export', name: '库位导出', module: 'warehouse', action: 'export', sortOrder: 4 },
  { code: 'master.sku.view', name: '查看SKU', module: 'master', action: 'view', sortOrder: 1 },
  { code: 'master.sku.edit', name: '编辑SKU', module: 'master', action: 'edit', sortOrder: 2 },

  // 入库
  { code: 'inbound.order.view', name: '查看入库订单', module: 'inbound', action: 'view', sortOrder: 1 },
  { code: 'inbound.order.create', name: '创建入库订单', module: 'inbound', action: 'create', sortOrder: 2 },
  { code: 'inbound.order.submit', name: '发布订单', module: 'inbound', action: 'submit', sortOrder: 3 },
  { code: 'inbound.order.cancel', name: '作废订单', module: 'inbound', action: 'cancel', sortOrder: 4 },
  { code: 'inbound.receive.execute', name: 'PDA收货执行', module: 'inbound', action: 'execute', sortOrder: 5 },
  { code: 'inbound.putaway.execute', name: 'PDA上架执行', module: 'inbound', action: 'execute', sortOrder: 6 },
  { code: 'inbound.putaway.override', name: '强制非推荐库位', module: 'inbound', action: 'override', sortOrder: 7 },
  { code: 'inbound.iqc.execute', name: '质检执行', module: 'inbound', action: 'execute', sortOrder: 8 },
  { code: 'inbound.iqc.bypass', name: '跳过质检', module: 'inbound', action: 'bypass', sortOrder: 9 },
  { code: 'inbound.exception.create', name: '登记异常', module: 'inbound', action: 'create', sortOrder: 10 },
  { code: 'inbound.exception.approve', name: '异常审批', module: 'inbound', action: 'approve', sortOrder: 11 },

  // 出库
  { code: 'outbound.order.view', name: '查看出库订单', module: 'outbound', action: 'view', sortOrder: 1 },
  { code: 'outbound.order.create', name: '创建出库订单', module: 'outbound', action: 'create', sortOrder: 2 },
  { code: 'outbound.allocate.execute', name: '执行分配', module: 'outbound', action: 'execute', sortOrder: 3 },
  { code: 'outbound.pick.execute', name: '拣货执行', module: 'outbound', action: 'execute', sortOrder: 4 },
  { code: 'outbound.verify.execute', name: '出库复核', module: 'outbound', action: 'execute', sortOrder: 5 },
  { code: 'outbound.ship.confirm', name: '确认发运', module: 'outbound', action: 'execute', sortOrder: 6 },
  { code: 'pick.route.plan', name: '拣货路径规划', module: 'outbound', action: 'plan', sortOrder: 7 },

  // 库存
  { code: 'inventory.view', name: '查看库存', module: 'inventory', action: 'view', sortOrder: 1 },
  { code: 'inventory.adjust', name: '库存调整', module: 'inventory', action: 'edit', sortOrder: 2 },
  { code: 'inventory.freeze', name: '冻结库存', module: 'inventory', action: 'freeze', sortOrder: 3 },
  { code: 'inventory.unfreeze', name: '解冻库存', module: 'inventory', action: 'unfreeze', sortOrder: 4 },
  { code: 'attachment.upload', name: '上传附件', module: 'attachment', action: 'upload', sortOrder: 1 },
  { code: 'attachment.view', name: '查看附件', module: 'attachment', action: 'view', sortOrder: 2 },
  { code: 'task.view', name: '查看作业任务', module: 'task', action: 'view', sortOrder: 1 },
  { code: 'task.claim', name: '领取作业任务', module: 'task', action: 'claim', sortOrder: 2 },
  { code: 'todo.view', name: '查看作业待办', module: 'task', action: 'view', sortOrder: 3 },
  { code: 'stocktake.create', name: '创建盘点', module: 'inventory', action: 'create', sortOrder: 4 },
  { code: 'stocktake.execute', name: '盘点执行', module: 'inventory', action: 'execute', sortOrder: 5 },
  { code: 'stocktake.approve', name: '盘点审批', module: 'inventory', action: 'approve', sortOrder: 6 },

  // 预约/厂内物流
  { code: 'appointment.view', name: '查看预约', module: 'appointment', action: 'view', sortOrder: 1 },
  { code: 'appointment.approve', name: '预约审批', module: 'appointment', action: 'approve', sortOrder: 2 },
  { code: 'appointment.cert.approve', name: '证件审核', module: 'appointment', action: 'approve', sortOrder: 3 },
  { code: 'vehicle.inspect.execute', name: '车检确认', module: 'appointment', action: 'execute', sortOrder: 4 },
  { code: 'gate.release.execute', name: '正常放行', module: 'appointment', action: 'execute', sortOrder: 5 },
  { code: 'gate.release.approve', name: '异常放行审批', module: 'appointment', action: 'approve', sortOrder: 6 },

  // 报表
  { code: 'report.inventory.view', name: '库存报表', module: 'report', action: 'view', sortOrder: 1 },
  { code: 'report.kpi.view', name: '作业KPI', module: 'report', action: 'view', sortOrder: 2 },
  { code: 'report.exception.view', name: '异常统计', module: 'report', action: 'view', sortOrder: 3 },
  { code: 'dashboard.view', name: '仓储看板', module: 'report', action: 'view', sortOrder: 4 },
];

export interface RoleTemplate {
  code: string;
  name: string;
  description: string;
  clientTypes: string[];
  permissions: string[] | '*';
  scopeType?: 'ALL' | 'WAREHOUSE' | 'OWNER';
}

/** 角色模板 — 参照 §5.1 */
export const ROLE_TEMPLATES: RoleTemplate[] = [
  {
    code: 'ADMIN',
    name: '系统管理员',
    description: '全部权限 + 系统管理',
    clientTypes: ['PC'],
    permissions: '*',
    scopeType: 'ALL',
  },
  {
    code: 'WAREHOUSE_MANAGER',
    name: '仓库经理',
    description: '所辖仓库全部业务 + 终审',
    clientTypes: ['PC'],
    permissions: [
      'inbound.order.view', 'inbound.order.create', 'inbound.order.submit', 'inbound.order.cancel',
      'inbound.receive.execute', 'inbound.putaway.execute', 'inbound.putaway.override',
      'inbound.iqc.execute', 'inbound.exception.approve',
      'outbound.order.view', 'outbound.order.create', 'outbound.allocate.execute',
      'outbound.pick.execute', 'outbound.verify.execute', 'outbound.ship.confirm', 'pick.route.plan',
      'inventory.view', 'inventory.adjust', 'inventory.freeze', 'inventory.unfreeze',
      'attachment.upload', 'attachment.view', 'task.view', 'task.claim', 'todo.view',
      'stocktake.create', 'stocktake.execute', 'stocktake.approve',
      'appointment.view', 'appointment.approve', 'appointment.cert.approve',
      'gate.release.approve', 'vehicle.inspect.execute', 'gate.release.execute',
      'report.inventory.view', 'report.kpi.view', 'report.exception.view', 'dashboard.view',
      'workflow.task.view', 'workflow.task.approve',
      'warehouse.layout.view', 'warehouse.layout.edit', 'location.export',
      'master.sku.view', 'master.sku.edit',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'WAREHOUSE_SUPERVISOR',
    name: '仓库主管',
    description: '单仓入库/出库/库内/异常 + 一级审批',
    clientTypes: ['PC', 'PDA'],
    permissions: [
      'inbound.order.view', 'inbound.order.create', 'inbound.order.submit',
      'inbound.receive.execute', 'inbound.putaway.execute', 'inbound.putaway.override',
      'inbound.iqc.execute', 'inbound.exception.approve',
      'outbound.order.view', 'outbound.allocate.execute', 'outbound.pick.execute',
      'outbound.verify.execute', 'outbound.ship.confirm',
      'inventory.view', 'inventory.freeze', 'inventory.unfreeze',
      'attachment.upload', 'attachment.view', 'task.view', 'task.claim', 'todo.view',
      'stocktake.create', 'stocktake.execute', 'stocktake.approve',
      'appointment.view', 'appointment.approve', 'gate.release.approve',
      'workflow.task.view', 'workflow.task.approve',
      'report.exception.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'PLANNER',
    name: '计划员',
    description: '订单、波次、预约审核',
    clientTypes: ['PC'],
    permissions: [
      'inbound.order.view', 'inbound.order.create', 'inbound.order.submit',
      'outbound.order.view', 'outbound.order.create', 'outbound.allocate.execute', 'pick.route.plan',
      'appointment.view', 'appointment.approve',
      'inventory.view', 'report.inventory.view', 'report.kpi.view',
      'attachment.view', 'todo.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'RECEIVER',
    name: '收货员',
    description: 'PDA 收货/上架，可发起异常',
    clientTypes: ['PC', 'PDA'],
    permissions: [
      'inbound.order.view', 'inbound.receive.execute', 'inbound.putaway.execute',
      'inbound.exception.create', 'inbound.iqc.execute',
      'inventory.view', 'attachment.upload', 'attachment.view',
      'task.view', 'task.claim', 'todo.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'PICKER',
    name: '拣货员',
    description: 'PDA 拣货',
    clientTypes: ['PDA'],
    permissions: [
      'outbound.order.view', 'outbound.pick.execute', 'outbound.allocate.execute',
      'pick.route.plan', 'inventory.view',
      'attachment.view', 'task.view', 'task.claim', 'todo.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'IQC',
    name: '质检员',
    description: '质检清单确认',
    clientTypes: ['PC', 'PDA'],
    permissions: [
      'inbound.iqc.execute', 'inbound.order.view', 'inbound.exception.create',
      'inventory.view', 'inventory.freeze', 'inventory.unfreeze',
      'attachment.upload', 'attachment.view',
      'task.view', 'task.claim', 'todo.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'VERIFIER',
    name: '复核员',
    description: '出库复核（与拣货职责分离）',
    clientTypes: ['PC', 'PDA'],
    permissions: [
      'outbound.order.view', 'outbound.verify.execute', 'inventory.view',
      'attachment.view', 'task.view', 'task.claim', 'todo.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'OWNER_VIEWER',
    name: '货主只读',
    description: '仅查本货主库存与单据',
    clientTypes: ['PC'],
    permissions: [
      'inbound.order.view', 'outbound.order.view', 'inventory.view',
      'master.sku.view', 'attachment.view', 'todo.view',
    ],
    scopeType: 'OWNER',
  },
  {
    code: 'OWNER_PLANNER',
    name: '货主计划员',
    description: '本货主建单与只读库存',
    clientTypes: ['PC'],
    permissions: [
      'inbound.order.view', 'inbound.order.create',
      'outbound.order.view', 'outbound.order.create',
      'inventory.view', 'master.sku.view', 'attachment.view', 'todo.view',
    ],
    scopeType: 'OWNER',
  },
  {
    code: 'GATE_KEEPER',
    name: '车检/门卫',
    description: '预约、车检、道闸',
    clientTypes: ['PC', 'PDA'],
    permissions: [
      'appointment.view', 'appointment.cert.approve',
      'vehicle.inspect.execute', 'gate.release.execute',
      'todo.view',
    ],
    scopeType: 'WAREHOUSE',
  },
  {
    code: 'MASTER_DATA',
    name: '主数据员',
    description: '基础数据维护',
    clientTypes: ['PC'],
    permissions: [
      'master.sku.view', 'master.sku.edit',
      'warehouse.layout.view', 'warehouse.layout.edit',
      'location.import', 'location.export',
    ],
    scopeType: 'ALL',
  },
  {
    code: 'FINANCE',
    name: '财务',
    description: '报表、缴费、放行审批',
    clientTypes: ['PC'],
    permissions: [
      'report.inventory.view', 'report.kpi.view',
      'gate.release.approve', 'inventory.adjust', 'stocktake.approve',
      'workflow.task.view', 'workflow.task.approve',
      'todo.view',
    ],
    scopeType: 'ALL',
  },
];

/** WF-01 ~ WF-08 审批流定义 */
export const WORKFLOW_DEFS = [
  {
    code: 'WF-01',
    name: '临时无 PO 收货审批',
    module: 'inbound.receive',
    description: '收货时无有效 PO',
    triggerCondition: "po_status IN ('NOT_FOUND', 'CLOSED', 'INACTIVE')",
    nodes: [
      { nodeKey: 'node_1', name: '仓库主管审批', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR AND data_scope:warehouse_id', slaHours: 4 },
      { nodeKey: 'node_2', name: '采购确认（金额>阈值）', sortOrder: 1, assigneeRule: 'role:PLANNER', condition: 'estimated_amount > 10000', nodeType: 'conditional' },
    ],
    onApprove: { set_exception_status: 'APPROVED', allow_receive: true },
    onReject: { set_exception_status: 'REJECTED', block_receive: true },
  },
  {
    code: 'WF-02',
    name: '超收审批',
    module: 'inbound.receive',
    description: '实收 > PO 剩余量',
    triggerCondition: 'received_qty > po_remaining_qty',
    nodes: [
      { nodeKey: 'node_1', name: '仓库主管审批', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 4 },
    ],
    onApprove: { allow_over_receive: true },
    onReject: { block_receive: true },
  },
  {
    code: 'WF-03',
    name: '短收/破损特采',
    module: 'inbound.iqc',
    description: 'IQC 判定待特采',
    triggerCondition: "iqc_result = 'SPECIAL'",
    nodes: [
      { nodeKey: 'node_1', name: '质检主管', sortOrder: 0, assigneeRule: 'role:IQC', slaHours: 8 },
      { nodeKey: 'node_2', name: '仓管主管', sortOrder: 1, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 4 },
    ],
    onApprove: { handle_result: 'SPECIAL_RECEIVE' },
    onReject: { handle_result: 'REJECT' },
  },
  {
    code: 'WF-04',
    name: '临时开储位',
    module: 'inbound.putaway',
    description: '推荐库位满/属性不符',
    triggerCondition: 'location_full OR attribute_mismatch',
    nodes: [
      { nodeKey: 'node_1', name: '仓库主管审批', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 2 },
    ],
    onApprove: { handle_result: 'TEMP_LOCATION' },
    onReject: { handle_result: 'REJECT' },
  },
  {
    code: 'WF-05',
    name: '调整 PO 数量',
    module: 'inbound.order',
    description: '需修改 PO 以匹配实物',
    triggerCondition: 'po_qty_mismatch',
    nodes: [
      { nodeKey: 'node_1', name: '采购确认', sortOrder: 0, assigneeRule: 'role:PLANNER', slaHours: 8 },
      { nodeKey: 'node_2', name: '主管审批', sortOrder: 1, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 4 },
    ],
    onApprove: { handle_result: 'ADJUST_PO' },
    onReject: { handle_result: 'REJECT' },
  },
  {
    code: 'WF-06',
    name: '拒收退货',
    module: 'inbound.receive',
    description: '整批/部分拒收',
    triggerCondition: 'reject_shipment',
    nodes: [
      { nodeKey: 'node_1', name: '仓库主管', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 4 },
      { nodeKey: 'node_2', name: '采购确认', sortOrder: 1, assigneeRule: 'role:PLANNER', slaHours: 8 },
    ],
    onApprove: { handle_result: 'RETURN' },
    onReject: { handle_result: 'REJECT' },
  },
  {
    code: 'WF-07',
    name: '未缴费道闸放行',
    module: 'appointment.gate',
    description: 'PDA 确认后未缴费',
    triggerCondition: 'fee_not_paid',
    nodes: [
      { nodeKey: 'node_1', name: '现场主管', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 1 },
      { nodeKey: 'node_2', name: '财务确认', sortOrder: 1, assigneeRule: 'role:FINANCE', slaHours: 4 },
    ],
    onApprove: { gate_release: true },
    onReject: { gate_release: false },
  },
  {
    code: 'WF-08',
    name: '库存调整',
    module: 'inventory.adjust',
    description: '盘盈盘亏、状态变更',
    triggerCondition: 'inventory_adjustment',
    nodes: [
      { nodeKey: 'node_1', name: '仓库主管', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 4 },
      { nodeKey: 'node_2', name: '财务确认', sortOrder: 1, assigneeRule: 'role:FINANCE', slaHours: 8 },
    ],
    onApprove: { apply_adjustment: true },
    onReject: { apply_adjustment: false },
  },
  {
    code: 'WF-09',
    name: '材料领用审批',
    module: 'procurement.material',
    description: '入库/出库单材料需求提交审批',
    triggerCondition: 'material_approval_submitted',
    nodes: [
      { nodeKey: 'node_1', name: '仓库主管审批', sortOrder: 0, assigneeRule: 'role:WAREHOUSE_SUPERVISOR', slaHours: 4 },
    ],
    onApprove: { material_approval: 'APPROVED' },
    onReject: { material_approval: 'REJECTED' },
  },
];

/** 菜单权限码映射 — 与 navRoutes 路径对应 */
export const MENU_DEFS: Array<{
  key: string;
  name: string;
  path?: string;
  permissionCode?: string;
  children?: typeof MENU_DEFS;
}> = [
  {
    key: 'system',
    name: '系统管理',
    children: [
      { key: 'system-users', name: '用户管理', path: '/system/users', permissionCode: 'system.user.view' },
      { key: 'system-roles', name: '角色管理', path: '/system/roles', permissionCode: 'system.role.view' },
      { key: 'system-workflows', name: '审批流配置', path: '/system/workflows', permissionCode: 'workflow.config.view' },
      { key: 'system-tasks', name: '审批待办', path: '/system/tasks', permissionCode: 'workflow.task.view' },
      { key: 'system-logs', name: '操作日志', path: '/profile/settings/logs', permissionCode: 'system.audit.view' },
    ],
  },
  {
    key: 'warehouse',
    name: '仓配一体化',
    children: [
      { key: 'appointment', name: '预约', path: '/warehouse/ops/appointment', permissionCode: 'appointment.view' },
      { key: 'inbound', name: '入库单', path: '/inbound', permissionCode: 'inbound.order.view' },
      { key: 'putaway', name: '上架任务', path: '/putaway', permissionCode: 'inbound.putaway.execute' },
      { key: 'pda-receive', name: 'PDA收货', path: '/pda/receive', permissionCode: 'inbound.receive.execute' },
      { key: 'outbound', name: '出库', path: '/outbound', permissionCode: 'outbound.order.view' },
      { key: 'outbound-verify', name: '出库复核', path: '/outbound', permissionCode: 'outbound.verify.execute' },
      { key: 'inventory-query', name: '实时库存', path: '/inventory/query', permissionCode: 'inventory.view' },
      { key: 'inventory-adjust', name: '盘点调账', path: '/inventory/adjust', permissionCode: 'inventory.adjust' },
      { key: 'stocktake', name: '盘点作业', path: '/stocktake', permissionCode: 'stocktake.execute' },
    ],
  },
  {
    key: 'master-data',
    name: '基础数据',
    children: [
      { key: 'skus', name: 'SKU', path: '/master/skus', permissionCode: 'master.sku.view' },
      { key: 'locations', name: '仓库', path: '/master/locations', permissionCode: 'warehouse.layout.view' },
    ],
  },
];

export async function seedAuth(prisma: PrismaClient) {
  const permMap = new Map<string, string>();

  for (const p of PERMISSION_DEFS) {
    const perm = await prisma.permission.upsert({
      where: { code: p.code },
      update: { name: p.name, module: p.module, action: p.action, sortOrder: p.sortOrder ?? 0 },
      create: p,
    });
    permMap.set(p.code, perm.id);
  }

  const allPermIds = Array.from(permMap.values()).filter(
    (id) => id !== permMap.get('*'),
  );

  for (const tpl of ROLE_TEMPLATES) {
    const role = await prisma.role.upsert({
      where: { code: tpl.code },
      update: {
        name: tpl.name,
        description: tpl.description,
        clientTypes: tpl.clientTypes,
      },
      create: {
        code: tpl.code,
        name: tpl.name,
        description: tpl.description,
        clientTypes: tpl.clientTypes,
      },
    });

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });

    const permIds =
      tpl.permissions === '*'
        ? allPermIds
        : tpl.permissions
            .map((c) => permMap.get(c))
            .filter((id): id is string => !!id);

    if (tpl.permissions === '*') {
      const starId = permMap.get('*');
      if (starId) permIds.push(starId);
    }

    if (permIds.length) {
      await prisma.rolePermission.createMany({
        data: permIds.map((permissionId) => ({ roleId: role.id, permissionId })),
        skipDuplicates: true,
      });
    }

    if (tpl.scopeType) {
      await prisma.roleDataScope.deleteMany({ where: { roleId: role.id } });
      await prisma.roleDataScope.create({
        data: { roleId: role.id, scopeType: tpl.scopeType },
      });
    }
  }

  // 菜单 seed
  await prisma.menu.deleteMany({});
  await seedMenusFixed(prisma, MENU_DEFS);

  // Admin user
  const adminRole = await prisma.role.findUnique({ where: { code: 'ADMIN' } });
  const passwordHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { username: 'admin' },
    update: { displayName: '系统管理员', passwordHash, isActive: true },
    create: {
      username: 'admin',
      displayName: '系统管理员',
      passwordHash,
      isActive: true,
    },
  });
  if (adminRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
      update: {},
      create: { userId: admin.id, roleId: adminRole.id },
    });
  }

  // Demo supervisor user
  const supervisorRole = await prisma.role.findUnique({ where: { code: 'WAREHOUSE_SUPERVISOR' } });
  const supervisorHash = await bcrypt.hash('super123', 10);
  const sjWarehouse = await prisma.warehouse.findFirst({ where: { code: 'SJ' } });
  const supervisor = await prisma.user.upsert({
    where: { username: 'supervisor' },
    update: {
      displayName: '仓库主管',
      passwordHash: supervisorHash,
      isActive: true,
      warehouseId: sjWarehouse?.id ?? undefined,
    },
    create: {
      username: 'supervisor',
      displayName: '仓库主管',
      passwordHash: supervisorHash,
      isActive: true,
      warehouseId: sjWarehouse?.id ?? null,
    },
  });
  if (supervisorRole) {
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: supervisor.id, roleId: supervisorRole.id } },
      update: {},
      create: { userId: supervisor.id, roleId: supervisorRole.id },
    });
  }

  await seedDemoScopedUsers(prisma);

  // Workflow definitions WF-01 ~ WF-08
  for (const wf of WORKFLOW_DEFS) {
    const def = await prisma.workflowDefinition.upsert({
      where: { code: wf.code },
      update: {
        name: wf.name,
        module: wf.module,
        description: wf.description,
        triggerCondition: wf.triggerCondition,
        onApprove: wf.onApprove,
        onReject: wf.onReject,
        isActive: true,
      },
      create: {
        code: wf.code,
        name: wf.name,
        module: wf.module,
        description: wf.description,
        triggerCondition: wf.triggerCondition,
        onApprove: wf.onApprove,
        onReject: wf.onReject,
        isActive: true,
      },
    });

    await prisma.workflowNode.deleteMany({ where: { definitionId: def.id } });
    for (const node of wf.nodes) {
      await prisma.workflowNode.create({
        data: {
          definitionId: def.id,
          nodeKey: node.nodeKey,
          name: node.name,
          sortOrder: node.sortOrder,
          assigneeRule: node.assigneeRule,
          condition: (node as { condition?: string }).condition ?? null,
          nodeType: (node as { nodeType?: string }).nodeType ?? 'sequential',
          slaHours: node.slaHours ?? null,
        },
      });
    }
  }

  // Assign all menus to ADMIN role
  if (adminRole) {
    const allMenus = await prisma.menu.findMany();
    await prisma.roleMenu.deleteMany({ where: { roleId: adminRole.id } });
    if (allMenus.length) {
      await prisma.roleMenu.createMany({
        data: allMenus.map((m) => ({ roleId: adminRole.id, menuId: m.id })),
        skipDuplicates: true,
      });
    }
  }

  console.log(`Auth seed: ${PERMISSION_DEFS.length} permissions, ${ROLE_TEMPLATES.length} roles, ${WORKFLOW_DEFS.length} workflows, demo SJ/owner users`);
}

async function seedDemoScopedUsers(prisma: PrismaClient) {
  const sj = await prisma.warehouse.findFirst({ where: { code: 'SJ' } });
  const ownerA = await prisma.owner.upsert({
    where: { code: 'DEMO01' },
    update: { name: '华东精细化工' },
    create: { code: 'DEMO01', name: '华东精细化工', defaultGoodsStatus: 'PENDING_QC' },
  });
  const ownerB = await prisma.owner.upsert({
    where: { code: 'C0001' },
    update: { name: '上海维家科技' },
    create: { code: 'C0001', name: '上海维家科技', defaultGoodsStatus: 'PENDING_QC' },
  });

  const accounts: Array<{
    username: string;
    displayName: string;
    password: string;
    roleCode: string;
    ownerIds?: string[];
  }> = [
    { username: 'planner_sj', displayName: '松江计划员', password: 'planner123', roleCode: 'PLANNER' },
    { username: 'receiver_sj', displayName: '松江收货员', password: 'receiver123', roleCode: 'RECEIVER' },
    { username: 'picker_sj', displayName: '松江拣货员', password: 'picker123', roleCode: 'PICKER' },
    { username: 'iqc_sj', displayName: '松江质检员', password: 'iqc123', roleCode: 'IQC' },
    { username: 'verifier_sj', displayName: '松江复核员', password: 'verifier123', roleCode: 'VERIFIER' },
    {
      username: 'owner_weijia',
      displayName: '货主维家',
      password: 'owner123',
      roleCode: 'OWNER_PLANNER',
      ownerIds: [ownerB.id],
    },
    {
      username: 'owner_hdjx',
      displayName: '货主华东精细',
      password: 'owner123',
      roleCode: 'OWNER_PLANNER',
      ownerIds: [ownerA.id],
    },
  ];

  for (const acc of accounts) {
    const role = await prisma.role.findUnique({ where: { code: acc.roleCode } });
    if (!role) continue;
    const passwordHash = await bcrypt.hash(acc.password, 10);
    const user = await prisma.user.upsert({
      where: { username: acc.username },
      update: {
        displayName: acc.displayName,
        passwordHash,
        isActive: true,
        warehouseId: sj?.id ?? undefined,
      },
      create: {
        username: acc.username,
        displayName: acc.displayName,
        passwordHash,
        isActive: true,
        warehouseId: sj?.id ?? null,
      },
    });
    await prisma.userRole.deleteMany({ where: { userId: user.id } });
    await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
    await prisma.ownerDataScope.deleteMany({ where: { userId: user.id } });
    if (acc.ownerIds?.length) {
      await prisma.ownerDataScope.createMany({
        data: acc.ownerIds.map((ownerId) => ({ userId: user.id, ownerId })),
        skipDuplicates: true,
      });
    }
  }
}

async function seedMenusFixed(
  prisma: PrismaClient,
  items: typeof MENU_DEFS,
  parentId: string | null = null,
  sortStart = 0,
) {
  let sort = sortStart;
  for (const item of items) {
    const menu = await prisma.menu.create({
      data: {
        parentId,
        name: item.name,
        path: item.path ?? null,
        permissionCode: item.permissionCode ?? null,
        sortOrder: sort,
        clientType: 'PC',
      },
    });
    sort += 1;
    if (item.children?.length) {
      await seedMenusFixed(prisma, item.children, menu.id, 0);
    }
  }
}
