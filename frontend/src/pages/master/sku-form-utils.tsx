import type { FormItemProps } from "antd";
import { Form } from "antd";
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
  packagingTypes?: Array<{ code: string; nameCn?: string; nameEn?: string; name?: string }>,
) {
  if (!packagingType) return false;
  const dict = packagingTypes?.find((p) => p.code === packagingType);
  const candidates = [packagingType, dict?.nameCn, dict?.nameEn, dict?.name].filter(Boolean) as string[];
  return candidates.some((text) => {
    const t = text.toLowerCase();
    return BARREL_KEYWORDS.some((k) => t.includes(k.toLowerCase()));
  });
}
