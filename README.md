# wms-demo

智能仓储 WMS MVP 骨架（多仓、多货主、特色危化品）。

## Windows 启动

### 1. PostgreSQL
```powershell
cd D:\WMS\wms-demo
docker compose up -d
```

### 2. 后端
```powershell
cd D:\WMS\wms-demo\backend
copy .env.example .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
npm run start:dev
```

验证：`curl http://localhost:3000/api/health`

### 3. 前端
```powershell
cd D:\WMS\wms-demo\frontend
npm install
npm run dev
```

浏览器：http://localhost:5173

## 文档
- docs/01-06 业务定稿
- contracts/openapi.yaml API 契约
- docs/06-多Agent协作说明.md 分工

## 架构约束
- InventoryService: increase/decrease/transfer/adjust
- 禁止 inbound/outbound 直接改 inventory 表
- 所有库存变动写 inventory_transactions
