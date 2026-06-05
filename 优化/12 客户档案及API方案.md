# 客户档案及 API 方案

## 1. 目标

销售管理中的「客户」为独立模块，与货主、供应商解耦。用户输入公司名称后，通过工商 API 自动填充档案，经人工确认后保存至 WMS。

**入口**：销售中心 → 销售管理 → 客户（`/sales/customers`）

## 2. 业务流程

```
输入公司名称 → 工商查询 → 缓存检查(7天) → 天眼查/mock → 自动填充表单 → 人工审核补充 → 保存至 WMS
```

| 步骤 | 说明 |
|------|------|
| 1 | 用户在「新建客户档案」输入公司名称，点击「工商查询」 |
| 2 | 后端 `GET /api/customers/company-lookup?name=` 归一化名称作为 lookupKey |
| 3 | 查 `company_api_cache`，未过期则直接返回（`fromCache: true`） |
| 4 | 未命中：若配置了天眼查密钥则调真实 API，否则返回 mock 数据 |
| 5 | 结果写入缓存，TTL 7 天 |
| 6 | 前端填充基础身份 Tab（全称、信用代码、法人、地址等） |
| 7 | 用户补充联系/财务/合同/业务规则/合规/备注后点击「保存至 WMS」 |
| 8 | `POST /api/customers` 写入 `customers` 表；`ownerId` 由后端自动关联首个货主 |

## 3. 数据模型

### 3.1 customers 表（扩展字段）

| 字段 | 类型 | 说明 |
|------|------|------|
| id | UUID | 主键 |
| owner_id | UUID | 货主（后端自动分配，前端不展示） |
| code | VARCHAR(32) | 客户编码，可自动生成 `C0001` |
| name | VARCHAR(128) | 公司全称 |
| short_name | VARCHAR(64) | 简称 |
| credit_code | VARCHAR(18) | 统一社会信用代码 |
| legal_person | VARCHAR(64) | 法定代表人 |
| reg_address | VARCHAR(256) | 注册地址 |
| business_address | TEXT | 经营地址 |
| customer_type | VARCHAR(32) | 客户类型 |
| industry | VARCHAR(64) | 行业 |
| customer_status | VARCHAR(32) | ACTIVE / SUSPENDED / BLACKLIST |
| contact_info | JSONB | 联系信息 |
| finance_info | JSONB | 财务结算（含 invoiceInfo 子对象） |
| contract_info | JSONB | 合同协议 |
| business_rules | JSONB | 业务规则 |
| compliance_info | JSONB | 资质合规 |
| customer_source | VARCHAR(32) | 客户来源 |
| customer_level | VARCHAR(32) | 客户等级 A/B/C |
| estimated_orders | VARCHAR(64) | 预估单量 |
| estimated_fee | VARCHAR(64) | 预估费用 |
| remark | TEXT | 备注 |
| reg_capital | VARCHAR(64) | 注册资本 |
| establish_date | VARCHAR(32) | 成立日期 |
| business_scope | TEXT | 经营范围 |
| reg_status | VARCHAR(32) | 登记状态 |
| api_source | VARCHAR(32) | tianyancha / mock |
| api_fetched_at | TIMESTAMP | 工商数据拉取时间 |

### 3.2 company_api_cache 表

| 字段 | 类型 | 说明 |
|------|------|------|
| lookup_key | VARCHAR(256) UNIQUE | 归一化公司名（小写去空格） |
| credit_code | VARCHAR(18) | 信用代码 |
| raw_data | JSONB | 原始响应 |
| mapped_data | JSONB | 映射后的标准结构 |
| source | VARCHAR(32) | 数据来源 |
| expires_at | TIMESTAMP | 过期时间 |

## 4. API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/customers/company-lookup?name=` | 工商查询（须在 `:id` 路由之前注册） |
| GET | `/api/customers?keyword=` | 客户列表，支持名称/编码/信用代码模糊搜索 |
| GET | `/api/customers/:id` | 客户详情 |
| POST | `/api/customers` | 创建客户档案（ownerId 可选，code 可选） |
| PUT | `/api/customers/:id` | 更新客户档案 |
| DELETE | `/api/customers/:id` | 删除客户 |

### 4.1 工商查询响应示例

```json
{
  "data": {
    "fullName": "某某有限公司",
    "creditCode": "91330000MAxxxxxx",
    "legalPerson": "张三",
    "regAddress": "浙江省杭州市...",
    "regCapital": "1000万人民币",
    "establishDate": "2018-06-15",
    "businessScope": "货物进出口...",
    "regStatus": "存续",
    "industry": "3PL",
    "source": "mock",
    "fromCache": false
  }
}
```

### 4.2 创建客户请求体（节选）

```json
{
  "name": "某某有限公司",
  "creditCode": "91330000MAxxxxxx",
  "customerStatus": "ACTIVE",
  "contactInfo": { "primaryContact": "李四", "phone": "13800138000" },
  "financeInfo": { "currency": "CNY", "paymentDays": "30" },
  "apiSource": "mock"
}
```

## 5. 前端页面结构

**CustomerMaintenancePage**（7 个 Tab，无货主/供应商 UI）：

| Tab | 字段组 |
|-----|--------|
| 基础身份 | 编码、全称、简称、信用代码、法人、地址、类型、行业、状态 |
| 联系信息 | 主联系人、职务、电话、邮箱、紧急联系人、通知偏好 |
| 财务结算 | 币种、结算方式、账期、信用额度、开票信息 |
| 合同协议 | 合同编号、有效期、费率模板、附件 |
| 业务规则 | 越库、退货、信用控制、库存策略 |
| 资质合规 | 行业许可证、审核状态、黑名单 |
| 其他备注 | 来源、等级、预估单量/费用、备注 |

## 6. 天眼查配置

在 `backend/.env` 中配置：

```env
TIANYANCHA_APP_KEY=your_app_key
TIANYANCHA_APP_SECRET=your_app_secret
```

未配置时自动使用 mock 数据，不影响演示与开发。

## 7. 与货主/供应商的关系

- **客户页面**：独立入口，不展示货主选择、不含供应商 Tab
- **货主/供应商**：仍可通过 `/master/partners` 维护（基础数据），出库等业务继续通过 `ownerId` 关联
- **创建客户**：后端 `defaultOwnerId()` 自动取系统中第一个货主；若无货主则返回 400 提示

## 8. 部署步骤

```bash
# 1. 启动数据库
docker compose up -d

# 2. 应用迁移并生成 Prisma Client
cd backend
npm run prisma:generate
npx prisma db execute --file prisma/migrations/20260605120000_customer_profile/migration.sql

# 3. 启动后端
npm run start:dev

# 4. 启动前端
cd ../frontend && npm run dev
```

验证：`GET http://localhost:3000/api/customers/company-lookup?name=测试公司`
