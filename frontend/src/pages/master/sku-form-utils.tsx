import type { FormItemProps } from "antd";
import { Form } from "antd";

import type { UnitSelectOption } from "./useUnitConfigOptions";

/** 必填项：无星号，通过红色边框标识 */
export function SkuRequiredItem({ className, rules, ...rest }: FormItemProps) {
  const labelText = typeof rest.label === "string" ? rest.label : "此项";
  return (
    <Form.Item
      {...rest}
      required={false}
      className={["sku-field-required", className].filter(Boolean).join(" ")}
      rules={rules ?? [{ required: true, message: `请填写${labelText}` }]}
    />
  );
}

const BARREL_KEYWORDS = ["桶", "barrel", "drum", "tank", "罐"];

export function isBarrelPackaging(
  packagingType?: string | null,
  allUnits?: UnitSelectOption[],
) {
  if (!packagingType) return false;
  const hit = allUnits?.find(
    (o) => o.symbol === packagingType || o.nameCn === packagingType || o.value === packagingType,
  );
  const candidates = [packagingType, hit?.nameCn, hit?.symbol].filter(Boolean) as string[];
  return candidates.some((text) => {
    const t = text.toLowerCase();
    return BARREL_KEYWORDS.some((k) => t.includes(k.toLowerCase()));
  });
}
