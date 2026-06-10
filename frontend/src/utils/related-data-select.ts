export interface RelatedDataConfig<T = object> {
  valueKey: keyof T & string;
  codeKey?: keyof T & string;
  nameKey: keyof T & string;
  searchKeys?: (keyof T & string)[];
  labelFn?: (item: T) => string;
}

export const ENTITY_SELECT = {
  owner: { valueKey: "id", codeKey: "code", nameKey: "name" },
  customer: { valueKey: "id", codeKey: "code", nameKey: "name" },
  supplier: { valueKey: "id", codeKey: "code", nameKey: "name" },
  warehouse: { valueKey: "id", codeKey: "code", nameKey: "name" },
  sku: { valueKey: "id", codeKey: "materialNo", nameKey: "nameCn" },
  material: { valueKey: "id", codeKey: "code", nameKey: "name" },
  unit: { valueKey: "unitCode", codeKey: "unitCode", nameKey: "nameCn" },
  dict: { valueKey: "code", codeKey: "code", nameKey: "name" },
  packagingType: { valueKey: "code", codeKey: "code", nameKey: "nameCn" },
} as const;

function fieldText<T extends object>(item: T, key: string): string {
  return String((item as Record<string, unknown>)[key] ?? "");
}

export function buildRelatedSelectOptions<T extends object>(
  items: T[],
  config: RelatedDataConfig<T>,
) {
  const { valueKey, nameKey, labelFn } = config;
  return items.map((item) => ({
    value: (item as Record<string, unknown>)[valueKey] as string | number,
    label: labelFn ? labelFn(item) : fieldText(item, nameKey),
  }));
}

export function createRelatedFilter<T extends object>(
  items: T[],
  config: RelatedDataConfig<T>,
) {
  const { valueKey, codeKey, nameKey, searchKeys = [] } = config;
  return (input: string, option?: { value?: string | number }) => {
    const q = input.trim().toLowerCase();
    if (!q) return true;
    const item = items.find((i) => (i as Record<string, unknown>)[valueKey] === option?.value);
    if (!item) return false;
    const keys = [codeKey, nameKey, ...searchKeys].filter(Boolean) as string[];
    return keys.some((k) => fieldText(item, k).toLowerCase().includes(q));
  };
}

export function relatedDisplayName(
  item: object | null | undefined,
  nameKey: string,
  fallback = "—",
) {
  if (!item) return fallback;
  const name = fieldText(item, nameKey);
  return name.trim() ? name : fallback;
}
