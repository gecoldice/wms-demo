# 名词表与核心实体（定稿）

## 1. 组织层级
大区 (Region) └── 仓库 (Warehouse) 例：上海大区 → 松江仓库 └── 仓间 (Compartment) 例：A1 仓间（含温藏/危藏/资质等属性） └── 库区 (Zone) 例：收货区、存储区、待检区… └── 库位 (Location) 例：SHSJ-A1-01-02-03


## 2. 业务名词 ↔ 系统实体

| 现场说法 | 系统实体 | 编码示例 |
|----------|----------|----------|
| 预约/ASN | 入库预约 InboundASN | ASN20260526001 |
| 入库单 | 入库单 InboundOrder | IN20260526001 |
| 收货 | 收货明细 ReceiveLine | — |
| 放货位 | 上架任务 PutawayTask | PT20260526001 |
| 客户订单 | 出库单 OutboundOrder | OUT20260526001 |
| 拣货 | 拣货任务 PickTask | PK20260526001 |
| 复核 | 复核记录 VerifyRecord | VF20260526001 |
| 库存 | 库存 Inventory | 见 §4 维度 |
| 货物状态 | Inventory.goods_status | 良好、BLOCK、待质检… |
| 货主 | Owner | OWN001 |

## 3. SKU 主数据字段（第一阶段全部建字段，部分可后填）

### 3.1 基础
| 字段 | 必填 | 说明 |
|------|------|------|
| owner_id | 是 | 货主 |
| material_no | 是 | 货主物料号 |
| barcode | 是 | 主条码 |
| name_cn / name_en | 是 | 中英文品名 |
| spec | 否 | 规格 |
| unit | 是 | 单位（见包装类型字典） |
| cargo_type_code | 是 | 货物类型 G/J/Y/B/M/P/H/N/9/S/U/K |
| packaging_type | 否 | 手提桶/IBC罐/托盘等 |
| batch_managed | 是 | 是否批号管理 |
| expiry_managed | 是 | 是否效期管理 |
| temperature_control_type | 否 | 温控类型 |
| shelf_life_days | 否 | 质保期（天） |

### 3.2 危险品 DG 属性（危险化学品仓核心）
| 字段 | 说明 |
|------|------|
| un_no | UNNo |
| cas_no | CASNO |
| flash_point | 闪点 |
| pg | PG |
| dg_class | Class* |
| owner_class | 货主 Class |
| subsidiary_risk | 副危 |
| acid_base_type | 酸碱类型 |
| fire_risk | 火灾危险性 |
| fire_fighting_measures | 消防措施 |
| ghs_category | GHS 分类 |
| psn | PSN |
| marine_pollutant | 海污 |
| organic_inorganic | 有机/无机 |
| report_threshold | 申报临界值 |
| shanghai_restrict | 上海禁限控 |
| density / density_unit | 密度 |
| concentration | 浓度（不能为空时前端校验） |
| tank_type | 罐型 |
| sadt_sapt | SADT/SAPT |
| item_2828 | 2828 项 |
| mixing_taboo | 混放禁忌 |
| physical_form | 物理形态 |
| other_attrs | 其它属性 |
| monitored_chemical | 监控化学品 |
| special_controlled | 特别管控化学品 |
| key_supervised | 重点监管化学品 |
| is_mixture | 混合物 |
| explosive_precursor | 易制爆 |
| drug_precursor | 易制毒 |
| highly_toxic | 剧毒品 |

### 3.3 货物类型字典
| 编码 | 名称 |
|------|------|
| G | 普货化工品 |
| J | 甲类 |
| Y | 乙类 |
| B | 丙 I 类 |
| M | 耗材 |
| P | 剧毒 |
| H | 高危 |
| N | 普危 |
| 9 | 9 类 |
| S | 普货 |
| U | 特种 |
| K | 普货 |

### 3.4 包装类型
使用字典表维护（PAILS/CARTON/IBC TANKS/PALLETS 等，见业务原文档全量列表）。

## 4. 库存维度（查询与唯一性）

### 4.1 库存查询要素（入库/出库/库存查询统一）
| 字段 | 说明 |
|------|------|
| owner_id | 货主 |
| customer_order_no | 客户订单号 |
| owner_material_no | 货主物料号 |
| batch_no | 批号 |
| name_cn / name_en | 货物中英文名 |
| inbound_date | 入库日期 |
| warehouse_name | 仓库名称 |
| zone_name | 库区名称 |
| cargo_category | 货物类别 |
| dg_class | Class |
| goods_status | 货物状态（见 §5） |
| sbu / ub | SBU / UB |
| purchase_order_no | 采购单号 |
| factory_code | 工厂编码 |
| location_code | 库位 |
| pid_no | PID No |
| bonded_type | 保税性质 |
| pallet_slip_no | 托单号 |
| pallet_barcode | 托盘条码 |
| carton_no | 箱号 |
| accounting_no | 核算单号 |
| expiry_date | 失效日期 |
| control_type | 控制类型 |
| customs_declaration_no | 报关单号 |
| un_no | UNNo |
| owner_biz_type | 货主业务类型 |
| owner_cargo_type | 货主货物类型 |

### 4.2 库存唯一键（建议）
**货主 + 库位 + 货主物料号 + 批号 + 箱号/托盘条码（若存在）+ 货物状态 + 关键单证维度（客户订单号、PID、保税性质等按业务确认）**

> MVP 实现建议：数据库用 `inventory` 宽表存上述维度；`inventory_key_hash` 做唯一约束防重复入账。

## 5. 货物状态字典（goods_status）

良好、报废、变形、查验、二次封箱、封存、改包装、过期、零头、内好外破、内破外好、破损、全破、释放、渗漏、手写批号、生锈、退货、污染、无桶盖、销毁、异常、样品、已热封、脏污、取样、待处理、BLOCK、正常、损坏、一级变形、二级变形、三级变形、隔离、标签异常、桶盖异常、退回、召回、待质检、REWORK、合格品

**规则：**
- 默认收货入账状态：**待质检** 或 **良好**（按货主配置，默认待质检更安全）
- **BLOCK / 隔离 / 待质检**：不可分配给出库（拣货拦截）
- **合格品 / 良好 / 正常**：可出库（仍要符合危品混放禁忌校验，第二阶段加强）
- 状态变更必须写操作日志 + 库存事务备注

## 6. 仓间（Compartment）属性
| 字段 | 说明 |
|------|------|
| code / name | 仓间编码、名称 |
| category | 仓间类别 |
| billing_mode | 计费模式 |
| pallet_capacity | 可用资源(托盘) |
| max_storage_tons | 最大存货量(吨) |
| area_sqm | 可用资源(平方米) |
| temperature_type | 温藏类型 |
| required_temperature | 要求设定温度(℃) |
| hazard_storage_type | 危藏类型 |
| storage_type | 储藏类型 |
| fire_risk / fire_fighting / ghs | 同 SKU 语义 |
| qualifications | 仓库资质、适用业务、货类等 |
| manager / team / equipment | 运营信息 |
| is_yard / areas | 是否堆场、仓库/堆场面积 |

## 7. 库区类型（第一阶段全部启用）
收货区、发货区、存储区、拣货区、不良品区、耗材区、待检区、分装区、停车区

## 8. 库位编码规则
- 格式：`{大区简码}{城市/仓库简码}-{仓间}-{排}-{列}-{层}`
- 示例：**SHSJ-A1-01-02-03**
  - SH：上海大区
  - SJ：松江仓库
  - A1：A1 仓间
  - 01：第一批（排）
  - 02：第二列
  - 03：第三层

## 9. 库存业务规则
- **禁止负库存**
- 库存变动仅允许通过 **inventory 服务**（收货增加、上架转移、拣货扣减、调整、盘点差异）
- 多货主严格隔离：`owner_id` 贯穿所有单据与库存
- 上架/分配时校验：货物状态可出库性、仓间温藏/危藏与 SKU 要求匹配（MVP 先做规则占位 + 人工 override 日志）