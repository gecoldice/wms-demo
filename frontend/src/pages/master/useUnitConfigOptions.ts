import { useCallback, useEffect, useMemo, useState } from "react";
import { masterApi, type UnitDefinition } from "./api";

export interface UnitSelectOption {
  value: string;
  label: string;
  nameCn: string;
  symbol: string;
}

export interface SkuUnitConfigOptions {
  weightUnits: UnitSelectOption[];
  volumeUnits: UnitSelectOption[];
  lengthUnits: UnitSelectOption[];
  timeUnits: UnitSelectOption[];
  tempUnits: UnitSelectOption[];
  stockUnits: UnitSelectOption[];
  packagingUnits: UnitSelectOption[];
  packagingTypeUnits: UnitSelectOption[];
  loading: boolean;
  reload: () => void;
}

function toUnitOption(u: UnitDefinition): UnitSelectOption {
  const nameCn = u.nameCn?.trim() || u.unitCode;
  const symbol = u.unitSymbol?.trim() || u.unitCode;
  return {
    value: symbol,
    label: symbol,
    nameCn,
    symbol,
  };
}

function optionsOf(units: UnitDefinition[]) {
  const seen = new Set<string>();
  const out: UnitSelectOption[] = [];
  for (const u of units) {
    const opt = toUnitOption(u);
    if (seen.has(opt.symbol)) continue;
    seen.add(opt.symbol);
    out.push(opt);
  }
  return out;
}

function filterUnits(
  all: UnitDefinition[],
  category: string,
  subCategories?: string[],
) {
  return all.filter(
    (u) =>
      u.category === category &&
      (!subCategories?.length || subCategories.includes(u.subCategory)),
  );
}

function buildOptions(all: UnitDefinition[]): Omit<SkuUnitConfigOptions, "loading" | "reload"> {
  const weight = optionsOf(filterUnits(all, "MEASURE", ["WEIGHT"]));
  const volume = optionsOf(filterUnits(all, "MEASURE", ["VOLUME"]));
  const length = optionsOf(filterUnits(all, "MEASURE", ["LENGTH"]));
  const time = optionsOf(filterUnits(all, "TIME"));
  const temp = optionsOf(filterUnits(all, "TEMPERATURE"));
  const packaging = optionsOf(filterUnits(all, "PACKAGING"));
  const qtyBill = optionsOf(filterUnits(all, "BILLING", ["QTY_BILL"]));
  const stockMap = new Map<string, UnitSelectOption>();
  for (const o of [...qtyBill, ...weight, ...packaging]) {
    stockMap.set(o.symbol, o);
  }

  return {
    weightUnits: weight,
    volumeUnits: volume,
    lengthUnits: length,
    timeUnits: time,
    tempUnits: temp,
    stockUnits: [...stockMap.values()],
    packagingUnits: packaging,
    packagingTypeUnits: packaging,
  };
}

export function unitSelectOptions(items: UnitSelectOption[]) {
  return items.map((o) => ({ value: o.value, label: o.label }));
}

export function flattenUnitOptions(config: SkuUnitConfigOptions): UnitSelectOption[] {
  const map = new Map<string, UnitSelectOption>();
  for (const list of [
    config.weightUnits,
    config.volumeUnits,
    config.lengthUnits,
    config.timeUnits,
    config.tempUnits,
    config.stockUnits,
    config.packagingUnits,
    config.packagingTypeUnits,
  ]) {
    for (const o of list) map.set(o.symbol, o);
  }
  return [...map.values()];
}

/** 将已存值（符号或历史中文名）解析为仅单位的展示文本 */
export function unitDisplaySymbol(items: UnitSelectOption[], stored?: string | null) {
  if (!stored) return undefined;
  const hit = items.find(
    (o) => o.symbol === stored || o.value === stored || o.nameCn === stored,
  );
  return hit?.symbol ?? stored;
}

/** 将已存值匹配到当前选项 value（符号） */
export function resolveUnitValue(items: UnitSelectOption[], stored?: string | null) {
  if (!stored) return undefined;
  const hit = items.find(
    (o) => o.symbol === stored || o.value === stored || o.nameCn === stored,
  );
  return hit?.value ?? stored;
}

export function useUnitConfigOptions(): SkuUnitConfigOptions {
  const [all, setAll] = useState<UnitDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await masterApi.listUnitDefinitions();
      setAll(res.data);
    } catch {
      setAll([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return useMemo(() => ({ ...buildOptions(all), loading, reload: load }), [all, loading, load]);
}

export function firstUnitValue(items: UnitSelectOption[], fallback: string) {
  return items.length ? items[0].symbol : fallback;
}
