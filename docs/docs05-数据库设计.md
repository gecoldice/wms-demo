架构 Agent 生成 SQL 时按此表清单，字段与 docs/02 对齐：

核心表：

regions, warehouses, compartments, zones, locations
owners, suppliers, customers
skus, sku_dg_attributes（或 JSONB 扩展表）
dict_packaging_types, dict_cargo_types, dict_goods_status
users, roles, user_roles, owner_data_scope
inventory（宽表维度 + qty + version）
inventory_transactions
inbound_asn, inbound_orders, inbound_order_lines, receive_lines
putaway_tasks
outbound_orders, outbound_order_lines, pick_tasks, verify_records
stocktakes, stocktake_lines, inventory_adjustments
operation_logs
billing_snapshots（MVP 可选，记录计费维度快照）