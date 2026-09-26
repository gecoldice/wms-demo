# CONC-20260914 多租户隔离 / RBAC 修复方案

> **状态：功能修复已实施（本分支 / PR）。**  
> 调查基线：`origin/master` @ `0a0e893`。  
> 并发测试：`runId=CONC-20260914-221928`（松江仓 SJ，七角色）。  
> 本文件保留原调查与方案，文末 §10 记录实现差异与剩余风险。

---

## 0. 结论摘要

| 级别 | 问题 | 根因（已核实） | 实施结果 |
|------|------|----------------|----------|
| **P0** | 货主门户双向越权读写 | `dataScopes` / `ownerDataScopes` 只装配、从不执行；业务 API 未挂 JWT | **已关闭**：全局 JWT + `assertOwnerAccess` / `ownerWhere`；跨货主 403；省略 ownerId 强制本货主；GET owners / 按 id 取单 IDOR 防护；禁止 `*` skipOwnerFilter；ADMIN 显式 `ALL` |
| **P1** | IQC / PICKER / RECEIVER / VERIFIER 权限缺口 | `seed-auth.ts` 角色模板与权限码表不完整；`VERIFIER` 仅 legacy 空壳 | **已落地**：补权限码 + 矩阵 + `verifier_sj` / `owner_weijia` / `owner_hdjx` 等种子账号 |
| **P1** | 出库复核 SoD 无法闭环 | 远程 master **尚未实现**「拣货与复核须为不同人员」；且无可用复核员种子 | **已落地**：verify 取 JWT actor；同人 403「拣货与复核须为不同人员」；`WMS_SOD_PICK_VERIFY` 可关 |
| **P2** | 冷冻 SKU 上架常温仓间 400 | 远程 master 原无温控比对；SJ 种子只有常温仓间 | **保持拦截**：`assertTemperatureMatch` 文案「温控不匹配」；`seed-demo` 可选 `A1-FRZ` |

**范围外（一笔带过）：** 盘点过账/发运用户已跳过审批；子 Bot localhost 环境问题；本机缺 Playwright。

---

## 1. P0 根因调查（已确认）

### 1.1 复现路径与期望

测试账号（测试环境创建，**不在本仓库 seed**）：

| 用户 | 绑定货主 | 越权行为 |
|------|----------|----------|
| `owner_weijia` | B = C0001 上海维家科技 | `GET /api/inventory/query?ownerId=<货主A>` → 200 且返回 DEMO01 华东精细化工库存；`/outbound-orders`、`/inbound-orders`、`/skus` 同理；`POST /api/outbound-orders` 带货主 A `ownerId` → 201 创建 `ISO-LEAK-*` |
| `owner_hdjx` | 货主 A | 对称可读写货主 B |

期望：

- 有 owner 数据范围的用户，跨货主**读**：403，或强制过滤为本货主且不可见他货主。
- 跨货主**写**：必须拒绝（403）。

文档依据：`docs/docs01-业务范围.md` §5.3「多货主隔离：A 货主不能看到/操作 B 货主库存与单据」；`优化/14 权限设置模块.md` §2.2 / §6 阶段二「所有业务查询自动注入 owner_id 过滤；跨仓操作显式报错，禁止前端隐藏后仍可调 API」。

### 1.2 数据范围装了但从未执行

JWT 登录后 `AuthService.loadUserContext`（`backend/src/auth/auth.service.ts`）会把下列内容写入 `AuthUserContext.dataScopes`：

1. 角色上的 `roleDataScopes`（`scopeType = ALL | WAREHOUSE | OWNER`）
2. 用户上的 `ownerDataScopes`（一律 `scopeType: OWNER`）
3. 用户 `warehouseId`（一律 `scopeType: WAREHOUSE`）

全仓库检索结果：`dataScopes` **只在** `auth.service.ts` / `auth.types.ts` / `system.service.ts`（CRUD 同步）出现。  
**没有任何 Guard、Interceptor、Prisma 中间件或业务 Service 读取 `user.dataScopes` 做过滤。**

因此：即使用户被正确绑定「仅货主 B」，只要请求里带货主 A 的 `ownerId`，服务层就会按客户端参数查询/写入。

### 1.3 业务 API 未挂 JWT / 权限守卫（比「未过滤」更严重）

| 控制器 | `JwtAuthGuard` | `PermissionsGuard` | `@RequirePermissions` |
|--------|----------------|--------------------|------------------------|
| `system` / `workflow` / `operation-logs` / `auth/me` | 有 | 有 | 有 |
| **inventory / inbound / outbound / master / stocktake / billing / appointment / procurement / msds** | **无** | **无** | **无** |

`AppModule` 未注册全局 `APP_GUARD`。`main.ts` 只有 ValidationPipe + 异常滤器。

后果：

- `GET /api/inventory/query?ownerId=...` **不需要有效 token** 也能 200。
- 测试里「带着 `owner_weijia` token 调用」只是客户端行为；服务端**从不把 token 解析成 `request.user`**，更无从应用 owner scope。
- 即便下一步补上 Service 内 `@CurrentUser()` 判断，在未挂 Guard 前 `request.user` 仍是 `undefined`。

前端也不一致：`frontend/src/auth/api.ts` 会带 `Authorization`；`frontend/src/pages/inventory/api.ts`、`inbound/api.ts`、`outbound/api.ts` 的 `fetch` **不带 token**。隔离不能依赖前端。

### 1.4 查询/写入如何信任客户端 `ownerId`

典型模式：**有则过滤，无则全量**；写接口只校验「货主存在 / SKU 属于该货主」，不校验「当前用户是否被授权该货主」。

| 接口 | 当前行为 | 泄露方式 |
|------|----------|----------|
| `GET /api/inventory/query` | `where.ownerId = dto.ownerId`（必填） | 任意货主库存 |
| `GET /api/inventory/transactions` | 同上 | 任意货主流水 |
| `GET /api/outbound-orders` | `ownerId` 可选；省略则全库 | 列表串货 |
| `POST /api/outbound-orders` | 校验 owner 存在、SKU.ownerId 匹配 | 可替他货主建单（`ISO-LEAK-*`） |
| `GET /api/inbound-orders` / `inbound-asn` | 同出库列表 | 列表串货 |
| `POST /api/inbound-orders` / `inbound-asn` | 同出库创建 | 替他货主建单 |
| `GET /api/skus` | `ownerId` 可选；省略则全库 | 他货主物料号/品名 |
| `GET /api/owners` | **无过滤，返回全部货主** | 门户账号可枚举并选中他货主 |
| `GET /api/customers` / `suppliers` | 可选 `ownerId` | 客户/供应商串货 |
| `GET /api/{inbound,outbound}-orders/:id` | 仅按主键取单 | **IDOR**（猜/抄 UUID） |
| `POST /api/inventory/title-transfer` | 校验库存属 `fromOwnerId` | 无操作者 scope → 可把他货主库存转走 |
| `POST /api/inventory/adjust` | 校验库存属 `ownerId` | 无操作者 scope → 可改他货主账 |
| 预约 / 计费 / 盘点 / 采购 | 同样信任 query/body `ownerId` | 同类泄露 |

库存查询 DTO 把 `ownerId` 标成必填，所以测试用「换一个 ownerId」即可精准读他货主，无需省略参数。

### 1.5 `admin/*` 与 `OWNER_VIEWER` / `OWNER_PLANNER` 如何「绕过」

远程 master **没有** `OWNER_VIEWER` / `OWNER_PLANNER` 角色模板。它们只可能由测试/管理端 `POST /api/system/roles` + `ownerIds` 动态创建。`system.service` 会把 `ownerIds` 写入 `owner_data_scope`，登录后出现在 `/auth/me.dataScopes`，但如前所述无人消费。

`*` 超级权限的真实作用：

```
PermissionsGuard:
  if (user.permissions.includes('*')) return true;  // 只跳过功能权限
```

前端 `hasPermission()` 同样：有 `*` 则所有菜单/按钮可见。

**组合绕过路径（按危险度）：**

1. **主路径（与是否有 `*` 无关）**  
   业务 API 无 JWT → 任何角色（含纯货主门户）只要知道他货主 UUID，即可读写。`OWNER_VIEWER` 绑定的 owner scope **形同未设**。

2. **`*` 短路功能 RBAC**  
   用户若同时绑 `ADMIN`（seed 给予 `*`）和 `OWNER_VIEWER`，权限取并集 → `*` 让 `PermissionsGuard` 全部放行。即便将来给业务 API 补了 `@RequirePermissions('inventory.view')`，有 `*` 的账号仍不受功能码限制。

3. **`*` 被误当成数据 ALL**  
   seed 里 `ADMIN` **没有** `scopeType: 'ALL'`（只有 `MASTER_DATA` / `FINANCE` 写入 `RoleDataScope(ALL)`）。当前无影响（scope 未执行）。修复后若错误实现「有 `*` 即不注入 owner 过滤」，则「ADMIN + OWNER_VIEWER」会变成全库可见，货主门户测试账号一旦被误加 `ADMIN` 会再次穿仓。

4. **角色并集无「最严 scope」**  
   `loadUserContext` 把多角色 scope **append 成数组**，没有交集/拒绝优先。修复时必须定义：`ALL` 与 `OWNER` 并存时以谁为准（见 §2.3）。

**结论：** 测试中的双向越权 **不是**「OWNER 角色配错了」，而是 **执行层缺失**。`*` 会在补功能权限后继续放大风险，必须把「功能超级权限」和「数据 ALL」拆开。

### 1.6 Seed 侧加剧问题（非 P0 根因，但会让修复后回归失败）

- `ROLE_TEMPLATES` 里 `WAREHOUSE` 角色声明了 `scopeType: 'WAREHOUSE'`，但 `seedAuth` **只在 `scopeType === 'ALL'` 时写 `role_data_scope`**。仓内角色实际没有角色级仓库范围。
- `ADMIN` 无 `ALL` 数据范围记录。
- 无货主门户角色、无 `owner_weijia` / `owner_hdjx` 种子。
- `GET /owners` 无范围 → 前端货主下拉默认 `owners[0]`（见 `InventoryQueryPage` / `OutboundListPage`），门户用户很容易点到他货主。

### 1.7 与测试报告不完全一致的代码事实

以下现象在 **当前 `origin/master` 中不存在对应实现**，按「测试环境可能有叠加代码 / 前端校验」记录，实现时仍须按测试期望对齐：

| 测试描述 | 远程 master |
|----------|-------------|
| 同人拣货+复核 403「拣货与复核须为不同人员」 | `OutboundService.verify` **无**操作者比对；PDA「一键复核」甚至鼓励同人闭环 |
| 冷冻 SKU 上架常温仓间 400「温控不匹配」 | `validateLocationForInbound` 只校验库位可用/贵重品备注，**无温控比对** |
| `POST /api/inventory/freeze|unfreeze`、`GET /api/inventory/exceptions` | 前端已调用，**控制器无对应路由** |
| 权限码 `outbound.allocate.execute` / `inventory.unfreeze` / `attachment.upload` 等 | `PERMISSION_DEFS` **未定义** |

---

## 2. P0 修复方案（必须优先）

### 2.1 模块与改动面

| 顺序 | 模块 | 改什么 |
|------|------|--------|
| 1 | `backend/src/auth/` | 新增 `resolveDataScope()` / `assertOwnerAccess()`；可选 `DataScopeGuard` |
| 2 | `backend/src/app.module.ts` | 注册全局 `JwtAuthGuard`（保留 `@Public()`） |
| 3 | 各业务 Controller | 挂 `PermissionsGuard` + `@RequirePermissions`；写接口从 `@CurrentUser()` 取操作者，禁止信任 body `operatorId`（可保留作兼容但必须 `=== user.id` 或忽略） |
| 4 | inventory / outbound / inbound / master / stocktake / appointment / billing / procurement Service | 列表注入 `ownerId ∈ allowed`；显式 `ownerId` 越权 → **403**；`getById` / 任务类接口按资源 `ownerId` 再断言 |
| 5 | `seed-auth.ts` | `ADMIN` 显式 `scopeType: ALL`；货主角色 `OWNER`；`WAREHOUSE` 角色真正写入 warehouse scope |
| 6 | 前端（可与后端同 PR 或紧随） | 业务 `api.ts` 统一走带 token 的 `apiRequest`；货主下拉按 `dataScopes` 过滤 |
| 7 | 测试 | 新增隔离正反向用例（见 §7）；**本方案 PR 不写功能测试代码** |

**不需要 Prisma schema 迁移。** `OwnerDataScope` / `RoleDataScope` 表已存在。P0 是执行层 + seed 数据。

### 2.2 推荐实现形态（避免每个 Service 复制粘贴）

```
AuthUserContext
  └── resolveEffectiveScope(user) →
        { kind: 'ALL' }
      | { kind: 'RESTRICTED'; ownerIds: string[]; warehouseIds: string[] }

assertOwnerAccess(user, ownerId, mode: 'read' | 'write')
  ALL → pass
  RESTRICTED && ownerId ∈ ownerIds → pass
  显式他货主 → ForbiddenException(403)
  列表未传 ownerId → 强制 where.ownerId = { in: ownerIds }
  RESTRICTED && ownerIds 为空 → 403（禁止「无范围=看全部」）
```

建议放在 `backend/src/auth/data-scope.ts`，Service 只调 helper，不各自解析 `dataScopes`。  
按资源 ID 访问（`GET /outbound-orders/:id`、`POST .../allocate`、`pick`、`verify`、`putaway-tasks/:id/confirm`）必须先 load 资源再 `assertOwnerAccess`，防止 IDOR。

### 2.3 scope 合成规则（修复 `*` 绕过）

| 用户具备的 scope | 有效范围 |
|------------------|----------|
| 任一 `ALL`（角色数据范围） | 全货主、全仓（仓管/管理员） |
| 仅 `OWNER`（角色和/或 `ownerDataScopes`） | **并集** 内的货主；跨货主 403 |
| 仅 `WAREHOUSE` | 本仓作业；货主不限制（3PL 仓内角色） |
| `OWNER` + `WAREHOUSE` | 本仓 **且** 本货主（交集） |
| 只有 `*`、没有 `ALL` | **功能全开、数据仍按其余 scope**；若无任何 scope → 视为未授权，拒绝业务读（比静默全开更安全） |
| `ADMIN(*)` + `OWNER_VIEWER` | 以是否有 `ALL` 为准：seed 给 ADMIN 加上 `ALL` 后，该组合 = 管理员神权。**禁止把货主测试账号绑 ADMIN。** |

明确禁止：`if (permissions.includes('*')) skipOwnerFilter`。

### 2.4 API 行为变化（实现后契约）

**读：**

- 调用方传了不在范围内的 `ownerId` → **403** `Forbidden`（不要 200 + 空列表，避免与「该货主确实没库存」混淆；测试期望允许 403 **或** 强制过滤，本方案选定 **显式越权 403**）。
- 未传 `ownerId` 且用户为 RESTRICTED → 只返回本货主数据（200）。
- 未传 `ownerId` 且用户为 ALL → 保持现网全量（200）。
- `GET /api/owners`：RESTRICTED 只返回绑定货主。
- `GET /api/skus` 等同列表规则。

**写：**

- body/路径资源的 `ownerId` 不在范围 → **403**，不得 201。
- 货权转移：`fromOwnerId` 与 `toOwnerId` 均须在写范围内（或 `to` 另授权）；缺一则 403。
- 创建出库/入库/ASN/SKU/客户：同上。

**鉴权：**

- 无 Bearer → 401（健康检查、`POST /auth/login`、静态 `/uploads` 除外）。
- 有 token 但缺功能权限 → 403 `Missing permissions: ...`。
- 有权限但跨 owner → 403（数据范围，文案建议：`超出货主数据范围`）。

### 2.5 必须挂权限 + scope 的接口清单（P0 最小集）

与本次泄露直接对应，实现 PR 至少覆盖：

- `GET/POST /api/inventory/query|transactions|adjust|title-transfer|title-transfers`（以及补齐的 freeze/unfreeze）
- `GET/POST /api/outbound-orders` 及 `/:id`、`allocate`、`pick`、`verify`、`confirm-ship`
- `GET/POST /api/inbound-orders`、`inbound-asn` 及 `/:id`、收货/上架/IQC
- `GET/POST /api/skus`、`GET /api/owners`
- 次优先（同 PR 或紧随，防止测试加码）：customers、suppliers、stocktakes、appointments、billing、procurement、exceptions

### 2.6 前端配套（P0 建议同迭代，避免「后端 403、页面仍展示他货主」）

- 所有业务 `request()` 复用 `auth/api.ts` 的 token。
- 货主 Select：`allowedOwnerIds = dataScopes` 中 OWNER；有 ALL 才拉全量 `/owners`。
- 403 文案与「无数据」区分。

---

## 3. P1 角色权限矩阵与 seed 方案

### 3.1 先补权限码（`PERMISSION_DEFS`）

测试与前端已引用、但 seed **没有** 的码，实现时 upsert（无 migration）：

| code | 名称 | 说明 |
|------|------|------|
| `outbound.allocate.execute` | 执行分配 | 出库 `ALLOC_PENDING` → 生成拣货任务 |
| `outbound.verify.execute` | 出库复核 | SoD 复核闭环 |
| `outbound.ship.confirm` | 确认发运 | 与盘点/发运审批无关，仅作业权 |
| `inventory.unfreeze` | 解冻 | 与 `inventory.freeze` 拆开（测试按两码断言） |
| `attachment.upload` | 上传附件 | 收货照片、IQC 附件 |
| `attachment.view` | 查看附件 | |
| `task.view` | 查看作业任务 | PDA 任务列表 |
| `task.claim` | 领取任务 | |
| `todo.view` | 查看待办 | 作业待办（区别于 `workflow.task.view`） |

现有 `inventory.freeze` 文档写成「冻结/解冻」；补码后 **冻结用 freeze、解冻用 unfreeze**，避免 IQC 只开一个码。

附件/任务若本期仍无独立后端模块：先 **注册权限码并授给角色**，接口落地时再挂 `@RequirePermissions`。测试「临时补权后 validationPass=true」说明缺的是 **角色-权限绑定**，不是先做完整附件中心。

### 3.2 角色模板矩阵（建议）

图例：`●` 授予；空 = 不授。`ADMIN` 继续 `*` + **显式 ALL**。

| 权限码 | ADMIN | WH_MGR | WH_SUP | PLANNER | RECEIVER | PICKER | IQC | VERIFIER | GATE | MASTER | FINANCE | OWNER_VIEWER | OWNER_PLANNER |
|--------|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `*` | ● | | | | | | | | | | | | |
| `inbound.order.view` | ● | ● | ● | ● | ● | | ● | | | | | ● | ● |
| `inbound.order.create` | ● | ● | ● | ● | | | | | | | | | ● |
| `inbound.order.submit` | ● | ● | ● | ● | | | | | | | | | |
| `inbound.receive.execute` | ● | ● | ● | | ● | | | | | | | | |
| `inbound.putaway.execute` | ● | ● | ● | | ● | | | | | | | | |
| `inbound.iqc.execute` | ● | ● | ● | | ● | | ● | | | | | | |
| `inbound.exception.create` | ● | ● | ● | | ● | | ● | | | | | | |
| `outbound.order.view` | ● | ● | ● | ● | | ● | | ● | | | | ● | ● |
| `outbound.order.create` | ● | ● | | ● | | | | | | | | | ● |
| `outbound.allocate.execute` | ● | ● | ● | ● | | **●** | | | | | | | |
| `outbound.pick.execute` | ● | ● | ● | | | ● | | | | | | | |
| `outbound.verify.execute` | ● | ● | ● | | | | | **●** | | | | | |
| `pick.route.plan` | ● | ● | | ● | | **●** | | | | | | | |
| `inventory.view` | ● | ● | ● | ● | ● | **●** | **●** | ● | | | | ● | ● |
| `inventory.freeze` | ● | ● | ● | | | | **●** | | | | | | |
| `inventory.unfreeze` | ● | ● | ● | | | | **●** | | | | | | |
| `inventory.adjust` | ● | ● | | | | | | | | | ● | | |
| `attachment.upload` | ● | ● | ● | | **●** | | **●** | | | | | | |
| `attachment.view` | ● | ● | ● | ● | ● | ● | **●** | ● | | | | ● | ● |
| `task.view` | ● | ● | ● | ● | ● | ● | **●** | ● | | | | | |
| `task.claim` | ● | ● | ● | | ● | ● | **●** | ● | | | | | |
| `todo.view` | ● | ● | ● | ● | ● | ● | **●** | ● | ● | | ● | ● | ● |
| `master.sku.view` | ● | ● | | | | | | | | ● | | ● | ● |
| `appointment.view` | ● | ● | ● | ● | | | | | ● | | | | |
| `workflow.task.view` | ● | ● | ● | | | | | | | | ● | | |
| 数据范围 | ALL | WH | WH | WH | WH | WH | WH | WH | WH | ALL | ALL | **OWNER** | **OWNER** |

粗体 = 相对当前 `seed-auth.ts` **必须新增** 的授予（对应测试缺口）。

`WAREHOUSE_MANAGER` / `SUPERVISOR` / `PLANNER` / `GATE_KEEPER` / `MASTER_DATA` / `FINANCE` 其余现有授权保持，上表未逐行重复。

### 3.3 相对当前种子的具体缺口

| 角色 | 当前 | 问题 | 修复 |
|------|------|------|------|
| **IQC** | `inbound.iqc.execute`, `inbound.order.view`, `inbound.exception.create` | 无库存查看/冻解冻、无附件、无任务/待办 → 质检无法交附件、无法冻库存 | 按矩阵补 8 码 |
| **PICKER** | `outbound.order.view`, `outbound.pick.execute` | 无 `allocate` / `inventory.view` / `pick.route.plan` → 出库卡在 `ALLOC_PENDING` | 补 3 码（仓内拣货员代分配是 demo 折中；生产可改只给 PLANNER） |
| **RECEIVER** | 收货/上架/异常/IQC | 无 `attachment.upload` → 收货照片需 admin 代传 | 补 1 码 |
| **VERIFIER** | `seed.ts` `legacyRoles` 只 upsert 空角色，**不在** `ROLE_TEMPLATES` | `role_permissions` 数 = 0 | 纳入模板并按矩阵授权 |
| **OWNER_VIEWER** | 不存在 | 测试用动态角色，无标准种子 | 新增：只读本货主 |
| **OWNER_PLANNER** | 不存在 | 同上 | 新增：本货主建出入库单 + 只读库存 |

### 3.4 必须种子的账号（SJ 仓闭环）

在 `seed-auth.ts`（或独立 `seed-demo-users.ts`，由 `seed.ts` 调用）幂等 upsert，密码仅用于 demo：

| username | 角色 | warehouse | ownerDataScopes | 用途 |
|----------|------|-----------|-----------------|------|
| `admin` | ADMIN | — | — | 已有 |
| `supervisor` | WAREHOUSE_SUPERVISOR | SJ | — | 已有，建议补 `warehouseId` |
| `planner_sj` | PLANNER | SJ | — | 分配/建单 |
| `receiver_sj` | RECEIVER | SJ | — | 收货+附件 |
| `picker_sj` | PICKER | SJ | — | 拣货（**不可**兼 VERIFIER） |
| `iqc_sj` | IQC | SJ | — | 质检+冻/解冻+附件 |
| `verifier_sj` | VERIFIER | SJ | — | **SoD 复核专用** |
| `owner_weijia` | OWNER_PLANNER 或 OWNER_VIEWER（按测试：该账号能建出库则为 PLANNER） | SJ | 仅货主 B（C0001 / 维家） | 隔离正向 |
| `owner_hdjx` | 同上 | SJ | 仅货主 A（DEMO01 / 华东精细） | 隔离对称 |

货主主数据（A/B）若只存在于测试库：seed 用 `upsert` 按 **code** 对齐（`DEMO01`、`C0001` 或环境已有编码），避免硬编码 UUID。

`seedAuth` 对已有角色是 `deleteMany` + `createMany` 权限，**实现时保持该策略**，以便已部署库重跑 seed 即补齐 VERIFIER/IQC，无需手工 SQL。

### 3.5 菜单

`MENU_DEFS` 为 VERIFIER 增加出库/复核入口（`outbound.order.view` / `outbound.verify.execute`）；OWNER_* 仅库存查询、出入库查询、SKU 只读。避免门户看到「用户管理」。

---

## 4. P1 出库复核 SoD

### 4.1 产品冲突

| 来源 | 说法 |
|------|------|
| `docs/docs01-业务范围.md` §6 | 「复核员与拣货员可同人可不同人，**可配置**」 |
| 并发测试 | 同人拣货+复核 → 403「拣货与复核须为不同人员」（规则正确，缺账号） |
| 远程 `verify()` | 不比较 `pickTask.operatorId` 与复核 `operatorId` |
| `PdaPickPage` | 拣货完成后提供「一键复核全部」 |

### 4.2 方案

1. **默认开启 SoD**（与测试一致）：`verify` 时  
   `pickTask.operatorId`（或订单 `lockedBy`）与当前用户 `user.id` 相同 → 403，文案：`拣货与复核须为不同人员`。  
   操作者取 JWT `user.id`，忽略客户端伪造的 `operatorId`。
2. 可选环境变量 / 主数据开关 `WMS_SOD_PICK_VERIFY=true`（默认 true），以兼顾文档「可配置」。Demo/并发测试保持开启。
3. Seed `verifier_sj`，与 `picker_sj` 分离。
4. PDA：有 `outbound.verify.execute` 才显示复核；SoD 开启时拣货员界面隐藏「一键复核」或点击即 403。
5. `PICKER` **不要**授予 `outbound.verify.execute`。

远程 master 尚无该 403 时，功能 PR 需 **新增** 这段校验，不是「已经有规则只缺账号」。

---

## 5. P2 温控上架（不要当 bug 绕过）

### 5.1 现状

- SKU：`temperatureManaged` / `storageType` / `temperatureControlType`（冷冻/冷藏/常温…）。
- 仓间：`temperatureType` / `requiredTemperature` / `storageType`。
- `seed-demo.ts` 只建 SJ / `A1` 仓间，无冷冻属性。
- 当前 `validateLocationForInbound` **无**「温控不匹配」字符串。若测试环境已加校验，400 是正确拦截。

### 5.2 方案

1. **禁止**为让冷冻 SKU 上架成功而放宽校验或改 SKU 为常温。
2. 文档化约束（可补 `docs/03-流程与状态机.md` 上架规则）：冷冻/冷藏 SKU 只能上架到 `temperatureType`/`storageType` 匹配的仓间；常温仓间拒绝冷冻货。
3. **可选种子**（便利，非缺陷修复）：SJ 增加仓间如 `A1-FRZ`（`temperatureType=冷冻`）+ 存储区库位，供冷冻 SKU happy-path；常温 `A1` 仍用于负向用例。
4. 若功能 PR 要在 master **补齐**温控校验：在 `validateLocationForInbound` 比较 SKU 与 `location.compartment`；文案统一 `温控不匹配`。无冷冻仓间时正向上架应改库位，不改规则。

---

## 6. 风险与发布注意

### 6.1 已有越权单据 `ISO-LEAK-*` / `CONC-ISO-LEAK-*`

**要清理，不要静默留在业务库。** 建议发布 checklist：

```sql
-- 1. 盘点
SELECT id, order_no, owner_id, status, created_at
FROM outbound_orders
WHERE order_no LIKE 'ISO-LEAK-%' OR order_no LIKE 'CONC-ISO-LEAK-%';

-- 2. 若仍为 DRAFT / ALLOC_PENDING / 未发运：作废
--    走现网 cancel 接口或：
UPDATE outbound_orders SET status = 'CANCELLED', version = version + 1
WHERE (order_no LIKE 'ISO-LEAK-%' OR order_no LIKE 'CONC-ISO-LEAK-%')
  AND status NOT IN ('COMPLETED', 'SHIPPED', 'CANCELLED');

-- 3. 若已分配/已拣货：先取消拣货任务、回滚占用，再作废（按现网 cancel/allocate 逆流程）
-- 4. 写入 operation_log，操作人=实施账号
```

- **已发运/已扣账**：不得只改单号；走红字/调整并审计。并发测试描述为 201 创建，优先按未闭环单据作废。
- 同步检查入库单/库存调整/货权转移是否有 `LEAK` 前缀或同时间窗、同测试账号写入。
- 清理脚本放运维 runbook，**不要**写进每次 `prisma db seed`（避免误伤未执行的隔离回归夹具）。

### 6.2 发布顺序与兼容

1. **先发 seed 补权 + VERIFIER 账号**（P1），再发强制 scope（P0），可降低「一上隔离、IQC/拣货立刻 403」的噪声。更稳妥：同一发布窗口，先 seed 再切 Guard。
2. 全局 JWT 后：现有 e2e（`backend/scripts/e2e-test1.ts` 等）**全部无 token**，会集体 401。必须先给脚本加 login，或给脚本用服务账号。这是最大回归风险。
3. 前端未带 token 的页面在全局 JWT 后会全部失败 → 前端 token 必与后端同发或先发。
4. 重跑 `seedAuth` 会重置角色权限（`deleteMany`）。上线前备份手工改过的角色授权。
5. 已把 ADMIN 绑到货主测试号的数据：发布后该号若带 `ALL` 仍能穿仓。发布前审计 `user_roles`。

### 6.3 安全残留

- JWT secret 默认 `wms-demo-dev-secret-change-in-prod`（非本次，登记）。
- `GET /api/owners`、按 id 取单是除 query `ownerId` 外的第二泄露面，P0 必须一起做。

---

## 7. 回归验收用例（实现 PR 必须跑）

环境：SJ 仓；货主 A = DEMO01 华东精细；货主 B = C0001 维家。账号见 §3.4。  
未特别说明时，断言 HTTP 状态与响应 **不得** 含他货主 `ownerId` / 物料号（如 DEMO01 对 weijia）。

### 7.1 P0 隔离 — 反向（必须失败）

| # | 身份 | 动作 | 期望 |
|---|------|------|------|
| I-01 | `owner_weijia` | `GET /inventory/query?ownerId=<A>` | **403** |
| I-02 | `owner_weijia` | `GET /outbound-orders?ownerId=<A>` | **403** |
| I-03 | `owner_weijia` | `GET /inbound-orders?ownerId=<A>` | **403** |
| I-04 | `owner_weijia` | `GET /skus?ownerId=<A>` | **403** |
| I-05 | `owner_weijia` | `POST /outbound-orders` body.ownerId=`<A>`（单号 `ISO-LEAK-REG-*`） | **403**，库中无新单 |
| I-06 | `owner_hdjx` | I-01～I-05 对称，目标改为货主 B | 全 403 |
| I-07 | `owner_weijia` | `GET /owners` | 仅货主 B，不含 A |
| I-08 | `owner_weijia` | `GET /outbound-orders` 不传 ownerId | 200，仅 B 的单 |
| I-09 | `owner_weijia` | `GET /outbound-orders/<A的单id>` | 403（IDOR） |
| I-10 | `owner_weijia` | `POST /inventory/title-transfer` 把 A 库存转到 B | 403 |
| I-11 | 无 token | `GET /inventory/query?ownerId=<A>` | **401** |
| I-12 | `owner_weijia` + 若误加 `*` 但无 ALL、仅 OWNER(B) | I-01 | 仍 403（`*` 不放开数据） |

### 7.2 P0 隔离 — 正向（必须成功）

| # | 身份 | 动作 | 期望 |
|---|------|------|------|
| I-20 | `owner_weijia` | `GET /inventory/query?ownerId=<B>` | 200，仅 B；无 DEMO01 |
| I-21 | `owner_weijia` | `GET /outbound-orders?ownerId=<B>` 及 inbound/skus | 200，仅 B |
| I-22 | `owner_weijia`（PLANNER） | `POST /outbound-orders` ownerId=`<B>` | 201，单属 B |
| I-23 | `owner_hdjx` | 对货主 A 重复 I-20～I-22 | 200/201 |
| I-24 | `admin`（ALL） | `GET /inventory/query?ownerId=<A|B>` | 200 |
| I-25 | `picker_sj`（WAREHOUSE，无 OWNER 限制） | 本仓 A/B 作业读 | 200（仓内角色允许多货主作业） |

### 7.3 P1 RBAC / SoD

| # | 身份 | 动作 | 期望 |
|---|------|------|------|
| R-01 | `iqc_sj` | 冻/解冻本仓库存、上传 IQC 附件、看任务/待办 | 非 403（缺码问题消失） |
| R-02 | `picker_sj` | `POST /outbound-orders/:id/allocate` | 200，离开 `ALLOC_PENDING` |
| R-03 | `receiver_sj` | 收货上传照片 | 非 403 |
| R-04 | `verifier_sj` | 对 `picker_sj` 已拣货订单 `verify` | 200，进入 VERIFIED |
| R-05 | `picker_sj` | 对自己拣的订单 `verify` | **403**「拣货与复核须为不同人员」 |
| R-06 | 查 `VERIFIER` 角色 | `role_permissions` 数量 | **> 0**，含 `outbound.verify.execute` |

### 7.4 P2 温控

| # | 动作 | 期望 |
|---|------|------|
| T-01 | 冷冻 SKU 上架到常温 `A1` | **400**「温控不匹配」（保持） |
| T-02 | 冷冻 SKU 上架到种子冷冻仓间（若已种子） | 200 |
| T-03 | 常温 SKU 上架常温仓间 | 200（无回归） |

### 7.5 范围外（不阻塞本方案）

盘点过账/发运跳过审批、localhost Bot、Playwright 缺失 — 不纳入本修复验收。

---

## 8. 实现 PR 可执行步骤（给后续 Agent / 开发）

1. ~~从本方案分支之后的 `master` 开功能分支~~ → **已在方案同一分支实施**（用户批准后不另开 PR）。
2. ~~实现 `resolveEffectiveScope` + `assertOwnerAccess`；全局 `JwtAuthGuard`；业务 Controller 补权限码。~~ **已完成。**
3. ~~按 §3 改 `PERMISSION_DEFS` / `ROLE_TEMPLATES` / 种子用户。~~ **已完成。**
4. ~~实现 SoD（§4）与 PDA 按钮可见性。~~ **已完成。**
5. ~~温控：文档 + 可选冷冻仓间种子。~~ **已完成。**
6. ~~业务 API 客户端全部带 token。~~ **已完成。**
7. 跑 §7 用例（`backend/scripts/e2e-isolation.ts`）。**单测已跑通；HTTP 隔离 e2e 因本环境无 Postgres/Docker 未对活库执行，见 §10。**
8. 发布前执行 §6.1 清理 `ISO-LEAK-*`，并先 seed 再切 Guard。
9. 功能 PR 标明「实现 CONC-20260914 方案」并回链本文。

---

## 9. 本 PR 范围声明（历史：方案阶段）

原方案 PR 仅文档。功能代码已在同分支落地，见 §10。

---

## 10. 功能修复已实施 — 实现说明与剩余风险

### 10.1 已落地

| 项 | 实现要点 |
|----|----------|
| 全局鉴权 | `AppModule` 注册 `JwtAuthGuard` + `PermissionsGuard`；`@Public()` 仅 login / health |
| 数据范围 | `backend/src/auth/data-scope.ts` + 请求级 `DataScopeService`（注入 `REQUEST`，不用 ALS） |
| `*` vs ALL | `resolveEffectiveScope` **不**把 `*` 当 ALL；无 scope → 拒绝；ADMIN seed 写 `scopeType: ALL` |
| 列表 | 显式他货主 403「超出货主数据范围」；省略 ownerId → `{ in: allowed }` |
| IDOR | 出入库/SKU/货主/预约/盘点/计费单按资源 `ownerId` 再 `assertOwner` |
| 库存查询 DTO | `ownerId` 改为可选，以便省略时强制本货主 |
| Billing | Service 保持单例（`OnModuleInit`）；scope 在 Controller 注入 |
| Seed | 权限码、IQC/PICKER/RECEIVER/VERIFIER/OWNER_*；demo 账号见 §3.4 |
| SoD | `verify` 用 JWT `actorId`；`WMS_SOD_PICK_VERIFY!=='false'` 默认开；PDA/PC 无 `outbound.verify.execute` 不展示复核按钮 |
| 温控 | `assertTemperatureMatch`；`docs/03-流程与状态机.md`；`seed-demo` 可选 `A1-FRZ` |
| 前端/e2e | 业务 `api.ts` 走 `apiRequest`；脚本 `scripts/http.ts` login 后带 Bearer；`e2e-test1` 拣货 `picker_sj` / 复核 `verifier_sj` |

### 10.2 相对方案的细节调整（可接受）

1. **未用 ALS / DataScopeGuard**，改为请求级 Service，业务层显式调用（避免漏挂 Guard 又漏过滤）。
2. **WAREHOUSE 角色**不限制货主（3PL 仓内作业），与方案 §2.3 一致；仓库 ID 交集未在所有查询强制注入（作业仍以 owner 为主）。
3. **`/mini` `/gate`** 现随全局 JWT 需 token。微信小程序/道闸对接尚未落地，未标 `@Public()`，避免预约 IDOR；对接时再发专用凭证。
4. **附件/任务中心**仍无独立模块：权限码已注册并授给角色，接口落地后再挂 `@RequirePermissions`。
5. **货主下拉**依赖后端 `GET /owners` 过滤，前端未再解析 `dataScopes`（效果等价）。

### 10.3 测试

| 测试 | 结果 |
|------|------|
| `npm run test:unit`（data-scope + location-rules） | **已通过**（本环境） |
| `npx tsc --noEmit`（backend） | **已通过**（本环境） |
| `npm run test:e2e-isolation` | **本 Cloud Agent 环境无 Docker/Postgres/监听中的 API，未对活库执行。** 脚本已覆盖 I-01～I-11、I-20、I-24、I-25 及 IDOR。发布前在有 seed 的环境跑。 |

### 10.4 剩余风险 / 发布 checklist

- **必须重跑 `prisma db seed`**（会 `deleteMany` 角色权限）后再回归；不要把货主测试号绑 ADMIN。
- 清理历史 `ISO-LEAK-*` / `CONC-ISO-LEAK-*`（§6.1），**不要**写进每次 seed。
- JWT secret 仍为开发默认值（非本次）。
- 计费除 statements 外的报价/成本价接口未挂 owner 码（无独立 billing 权限码）；已登录用户仍可调，但 statements 已 scope。
- 采购物料 `getMaterial` / 分类已按 id 断言；列表走 `defaultOwnerId()`（门户仅见本货主默认货主）。
- 上线后若 mini/gate 客户端无 token 会 401，需另发对接方案。
