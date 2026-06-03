# 页面与接口清单（定稿）

## 1. PC 页面

| 页面 | 路由 | 角色 |
|------|------|------|
| 登录 | /login | 全部 |
| 大区/仓库/仓间 | /org/* | 管理员 |
| 货主/供应商/客户 | /master/partners | 管理员/文员 |
| SKU 维护（含 DG 字段） | /master/skus | 管理员 |
| 库位/库区 | /master/locations | 管理员 |
| ASN/入库单 | /inbound | 文员 |
| 收货 | /inbound/:id/receive | 收货员 |
| 上架任务 | /putaway | 上架员 |
| 入库查询 | /inbound/query | 文员 |
| 客户订单/出库单 | /outbound | 文员 |
| 拣货 | /outbound/:id/pick | 拣货员 |
| 复核 | /outbound/:id/verify | 复核员 |
| 出库查询 | /outbound/query | 文员 |
| 库存查询（全要素） | /inventory/query | 全部 |
| 库存调整 | /inventory/adjust | 管理员 |
| 盘点 | /stocktake/* | 管理员/文员 |
| 单据打印 | /print/:type/:id | 文员 |
| 操作日志 | /logs | 管理员 |

## 2. PDA / 现场页（在线；开发期网页大按钮）

| 页面 | 功能 |
|------|------|
| PDA 收货 | 扫 ASN、物料、批号、箱/托 |
| PDA 上架 | 扫源库位 → 目标库位 |
| PDA 拣货 | 按任务扫库位+箱号 |
| PDA 复核 | 扫出库单+明细复核 |

条码输入：支持 USB 扫码枪；无 PDA 时手输条码。

## 3. REST API（Phase 1 核心）

### 组织与主数据
- `GET/POST /api/regions|warehouses|compartments|zones|locations`
- `GET/POST /api/owners|suppliers|customers`
- `GET/POST/PUT /api/skus`（含 DG 扩展字段）
- `GET /api/dicts/{packaging-types|cargo-types|goods-status}`

### 库存
- `GET /api/inventory/query`（支持 docs/02 §4.1 全部查询参数，分页）
- `POST /api/inventory/adjust`
- `GET /api/inventory/transactions`

### 入库
- `POST/GET /api/inbound-asn`
- `POST/GET /api/inbound-orders`
- `POST /api/inbound-orders/:id/submit`
- `POST /api/inbound-orders/:id/start-receive`
- `POST /api/inbound-orders/:id/receive`（幂等键 `idempotency_key`）
- `POST /api/inbound-orders/:id/putaway-tasks`
- `POST /api/putaway-tasks/:id/confirm`
- `GET /api/inbound-orders/query`（要素同库存查询）

### 出库
- `POST/GET /api/outbound-orders`
- `POST /api/outbound-orders/:id/submit`
- `POST /api/outbound-orders/:id/allocate`
- `POST /api/outbound-orders/:id/pick`
- `POST /api/outbound-orders/:id/verify`
- `POST /api/outbound-orders/:id/confirm-ship`
- `GET /api/outbound-orders/query`

### 盘点
- `POST/GET /api/stocktakes`
- `POST /api/stocktakes/:id/freeze|count|complete`

### 系统
- `POST /api/auth/login`
- `GET /api/operation-logs`

完整路径定义见 `contracts/openapi.yaml`（由 Agent-架构 生成）。

## 4. 模块边界（多 Agent）

| 模块 | 后端目录 | 前端目录 |
|------|----------|----------|
| org/master | backend/src/master/ | frontend/src/pages/master/ |
| inventory | backend/src/inventory/ | frontend/src/pages/inventory/ |
| inbound | backend/src/inbound/ | frontend/src/pages/inbound/ |
| outbound | backend/src/outbound/ | frontend/src/pages/outbound/ |
| stocktake | backend/src/stocktake/ | frontend/src/pages/stocktake/ |
| auth | backend/src/auth/ | frontend/src/pages/auth/ |

**硬规则：inbound/outbound/stocktake 禁止直接 UPDATE inventory 表，只能调用 inventory 服务。**

## 5. 端到端验收脚本（测试 1 · 危品入库出库）

1. 创建货主 OWN_A、SKU（货主物料号 M001，UNNo 等填样例）
2. 创建仓间 A1、库位 `SHSJ-A1-01-02-03`（存储区）、收货区库位 `SHSJ-A1-RCV-01`
3. 创建 ASN：M001 × 10 桶，批号 B20260526
4. 收货 10，状态「待质检」→ 库存落在 RCV-01
5. 质检改状态「合格品」，上架至 A1-01-02-03
6. 创建客户订单，分配 → 拣货 10 → 复核 10 → 出库完成
7. 库存为 0；操作日志与 transaction 可追溯到人、单、批号

## 6. 多货主计费（MVP 范围）

- 仓间维度记录：计费模式、托盘/面积/吨容量
- 单据维度记录：货主、仓间、存储天数、入库日期（为计费准备）
- 第一阶段：**落数据字段 + 简单计费查询报表**；复杂结算放第二阶段