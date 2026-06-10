import type { ReactNode } from "react";
import { Descriptions, Modal } from "antd";
import type { Sku, SkuExtendedAttributes, SkuPackLevel } from "./api";
import { SKU_STATUS_LABELS } from "./sku-ghs-options";

function yn(v?: boolean) { return v ? "Y" : "N"; }

function row(label: string, value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (Array.isArray(value) && value.length === 0) return null;
  return { label, value: String(value) };
}

interface SkuFullscreenViewProps {
  open: boolean;
  onClose: () => void;
  sku: Sku | null;
  formValues: Record<string, unknown>;
  ownerName?: string;
}

export default function SkuFullscreenView({ open, onClose, sku, formValues, ownerName }: SkuFullscreenViewProps) {
  const v = formValues;
  const dg = formValues;
  const ext = (v.extendedAttributes ?? {}) as SkuExtendedAttributes;

  const sections: { title: string; items: { label: string; value: ReactNode }[] }[] = [
    {
      title: "物料信息",
      items: [
        row("客户/货主", ownerName), row("SKU No.", v.materialNo),
        row("中文品名", v.nameCn), row("英文品名", v.nameEn), row("商品副标题", v.subtitle),
        row("品牌", v.brand), row("货物类别", v.cargoCategory),
        row("助记码", v.mnemonicCode), row("商品图片", v.imageUrl ? "已上传" : null),
        row("是否危险品", yn(v.isDangerousGoods as boolean)),
        row("是否批次管理", yn(v.batchManaged as boolean)),
        row("是否温控管理", yn(v.temperatureManaged as boolean)),
        row("温藏类型", v.storageType), row("状态", SKU_STATUS_LABELS[(v.skuStatus as string) ?? "DRAFT"]),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
    {
      title: "物料分类",
      items: [
        row("一级分类", v.categoryLevel1), row("二级分类", v.categoryLevel2), row("三级分类", v.categoryLevel3),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
    {
      title: "基础信息",
      items: [
        row("重量单位", v.weightUnit), row("体积单位", v.volumeUnit), row("长度单位", v.lengthUnit),
        row("基本单位", v.unit), row("重量(基)", v.baseWeight), row("体积(基)", v.baseVolume),
        row("包装类型", v.packagingTypeCode), row("尺寸", v.dimensions), row("型号", v.model),
        row("款式", v.style), row("颜色", v.color), row("材质", v.material),
        row("最大库存", v.maxStock ? `${v.maxStock} ${v.maxStockUnit ?? ""}` : null),
        row("最小库存", v.minStock ? `${v.minStock} ${v.minStockUnit ?? ""}` : null),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
    {
      title: "库存管控",
      items: [
        row("序列号管理", yn(v.serialManaged as boolean)), row("效期预警天数", v.warningDays),
        row("安全库存", v.safetyStock ? `${v.safetyStock} ${v.safetyStockUnit ?? ""}` : null),
        row("有效期", v.shelfLifeDays ? `${v.shelfLifeDays} ${v.expiryUnit ?? "天"}` : null),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
    {
      title: "仓储作业",
      items: [
        row("拣货优先级", v.pickPriority), row("上架优先级", v.putawayPriority),
        row("禁放库区/库位", v.forbiddenZones),
        row("湿度范围", v.humidityMin != null || v.humidityMax != null ? `${v.humidityMin ?? ""}~${v.humidityMax ?? ""}%` : null),
        row("易碎品", yn(v.isFragile as boolean)), row("贵重品", yn(v.isValuable as boolean)),
        row("冷链品", yn(v.isColdChain as boolean)), row("堆叠要求", v.stackingRequirement),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
    {
      title: "包装物流",
      items: [
        row("长×宽×高", v.length != null ? `${v.length}×${v.width}×${v.height}` : null),
        row("净重", v.netWeight), row("毛重", v.grossWeight),
        row("包装规格", v.packagingSpec), row("箱规", v.cartonSpec), row("托盘码放标准", v.palletStandard),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
    {
      title: "财务属性",
      items: [
        row("成本价", v.costPrice), row("销售价", v.salePrice), row("税率(%)", v.taxRate),
        row("成本核算方法", v.costMethod), row("所属公司主体", v.companyEntity), row("备注", v.remark),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    },
  ];

  const packLevels = (v.packLevels ?? sku?.packLevels) as SkuPackLevel[] | undefined;
  if (packLevels?.length) {
    sections.push({
      title: "包装层级（EA/BOX/PALLET）",
      items: packLevels.map((p) => ({
        label: `L${p.level} ${p.unitCode}`,
        value: [
          `1${p.unitCode}=${p.eaRatio} EA`,
          p.barcode ? `条码 ${p.barcode}` : null,
          p.length != null ? `${p.length}×${p.width}×${p.height}` : null,
          p.grossWeight != null ? `毛重 ${p.grossWeight}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    });
  }

  if (ext.auxiliaryUnits?.length) {
    sections.push({
      title: "计量单位",
      items: ext.auxiliaryUnits.map((u, i) => ({
        label: `单位${i + 1}`,
        value: `${u.unitName ?? u.unitCode} (${u.unitType}, 换算=${u.conversionRate})`,
      })),
    });
  }
  if (ext.packagingSpecs?.length) {
    sections.push({
      title: "包装规格",
      items: ext.packagingSpecs.map((p, i) => ({
        label: p.specName ?? `规格${i + 1}`,
        value: `${p.packagingType ?? ""} 包装量=${p.packQty ?? ""}`,
      })),
    });
  }
  if (ext.batchAttributes?.length) {
    sections.push({
      title: "批次属性",
      items: ext.batchAttributes.map((b) => ({
        label: b.attrName ?? b.attrCode ?? "",
        value: `${b.attrType ?? ""} 必填=${b.required ? "Y" : "N"}`,
      })),
    });
  }
  const br = ext.barcodeRule;
  if (br?.ruleCode || br?.ruleName) {
    sections.push({
      title: "条码规则",
      items: [
        row("规则编码", br.ruleCode), row("规则名称", br.ruleName), row("条码类型", br.barcodeType),
        row("编码规则", br.encodingRule), row("码制", br.symbology),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    });
  }
  const qc = ext.qcScheme;
  if (qc?.schemeCode || qc?.schemeName) {
    sections.push({
      title: "质检方案",
      items: [
        row("方案编码", qc.schemeCode), row("方案名称", qc.schemeName), row("质检类型", qc.qcType),
        row("检验标准", qc.inspectionStandard), row("抽检比例", qc.samplingRate),
        row("检验项", qc.inspectionItems),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    });
  }

  if (v.isDangerousGoods) {
    sections.push({
      title: "危险品 GHS 信息",
      items: [
        row("GHS 危险大类", dg.ghsHazardCategories), row("H 码", dg.hStatements), row("P 码", dg.pStatements),
        row("UN 编号", dg.unNo), row("运输名称", dg.psn), row("危险货物类别", dg.dgClass),
        row("包装类别", dg.pg), row("闪点", dg.flashPoint), row("火灾危险性", dg.fireRisk),
        row("MSDS 附件", dg.msdsFileName ?? dg.msdsFileUrl),
      ].filter(Boolean) as { label: string; value: ReactNode }[],
    });
  }

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width="100vw"
      style={{ top: 0, maxWidth: "100vw", padding: 0 }}
      className="sku-fullscreen-modal"
      title={sku ? `SKU 全屏查看 · ${sku.materialNo} · ${sku.nameCn}` : "SKU 全屏查看"}
      destroyOnClose
    >
      {sections.filter((s) => s.items.length > 0).map((sec) => (
        <div key={sec.title} className="sku-fullscreen-section">
          <h3>{sec.title}</h3>
          <Descriptions bordered size="small" column={3}>
            {sec.items.map((item) => (
              <Descriptions.Item key={item.label} label={item.label}>{item.value}</Descriptions.Item>
            ))}
          </Descriptions>
        </div>
      ))}
    </Modal>
  );
}
