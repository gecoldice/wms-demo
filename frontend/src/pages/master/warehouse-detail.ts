import type { DockBerth, OrgTreeRegion } from "./api";
import { getCompartmentExt } from "./warehouse-config-meta";
import { getCompartmentStats } from "./warehouse-stats";
import {
  formatLocationShort,
  getLocationStatusLabel,
  type LocationStatusLabel,
} from "./warehouse-location-utils";
import {
  formatWarehouseTime,
  getWarehouseMeta,
  type WarehouseEntryMeta,
} from "./warehouse-entry-meta";
import type { WarehouseNavLevel } from "./warehouse-constants";

export interface WarehouseDetailRow {
  rowKey: string;
  level: WarehouseNavLevel;
  id: string;
  code: string;
  name: string;
  remark: string;
  zoneType?: string;
  locationCount?: number;
  locationShort?: string;
  locationStatus?: LocationStatusLabel;
  isActive?: boolean;
  isLocked?: boolean;
  warehouseType?: string;
  areaSqm?: number;
  totalPallets?: number;
  availableAreaSqm?: number;
  availablePallets?: number;
  createdBy: string;
  createdById: string;
  createdAt: string;
  updatedBy: string;
  updatedById: string;
  updatedAt: string;
}

function rowFrom(
  level: WarehouseNavLevel,
  id: string,
  code: string,
  name: string,
  dbCreatedAt?: string,
  dbUpdatedAt?: string,
  meta?: WarehouseEntryMeta,
  extra?: {
    zoneType?: string;
    locationCount?: number;
    warehouseType?: string;
    areaSqm?: number;
    totalPallets?: number;
    availableAreaSqm?: number;
    availablePallets?: number;
    locationShort?: string;
    locationStatus?: LocationStatusLabel;
    isActive?: boolean;
    isLocked?: boolean;
    dbRemark?: string;
  },
): WarehouseDetailRow {
  const m = meta ?? getWarehouseMeta(level, id);
  const remark =
    level === "location"
      ? extra?.dbRemark ?? m.remark ?? ""
      : m.remark ?? "";
  return {
    rowKey: `${level}:${id}`,
    level,
    id,
    code,
    name: level === "location" ? code : name,
    remark,
    zoneType: extra?.zoneType,
    locationCount: extra?.locationCount,
    locationShort: extra?.locationShort,
    locationStatus: extra?.locationStatus,
    isActive: extra?.isActive,
    isLocked: extra?.isLocked,
    warehouseType: extra?.warehouseType,
    areaSqm: extra?.areaSqm,
    totalPallets: extra?.totalPallets,
    availableAreaSqm: extra?.availableAreaSqm,
    availablePallets: extra?.availablePallets,
    createdBy: m.createdBy ?? "",
    createdById: m.createdById ?? "",
    createdAt: formatWarehouseTime(m.createdAt ?? dbCreatedAt),
    updatedBy: m.updatedBy ?? "",
    updatedById: m.updatedById ?? "",
    updatedAt: formatWarehouseTime(m.updatedAt ?? dbUpdatedAt),
  };
}

export interface WarehouseSelection {
  level: WarehouseNavLevel;
  regionId?: string;
  warehouseId?: string;
  compartmentId?: string;
  zoneId?: string;
  locationId?: string;
  berthId?: string;
}

export function collectDetailRows(
  tree: OrgTreeRegion[],
  berths: DockBerth[],
  selection: WarehouseSelection | null,
  occupiedLocationIds: Set<string> = new Set(),
): WarehouseDetailRow[] {
  if (!selection) return [];

  const { level, regionId, warehouseId, compartmentId, zoneId } = selection;

  if (level === "region") {
    const regions = regionId ? tree.filter((r) => r.id === regionId) : tree;
    return regions.map((r) =>
      rowFrom("region", r.id, r.code, r.name, r.createdAt, r.updatedAt),
    );
  }

  if (level === "warehouse") {
    const regions = regionId ? tree.filter((r) => r.id === regionId) : tree;
    return regions.flatMap((r) =>
      r.warehouses.map((w) =>
        rowFrom("warehouse", w.id, w.code, w.name, w.createdAt, w.updatedAt),
      ),
    );
  }

  if (level === "compartment") {
    for (const r of tree) {
      for (const w of r.warehouses) {
        if (warehouseId && w.id !== warehouseId) continue;
        return w.compartments.map((c) => {
          const ext = getCompartmentExt(c.id);
          const dbArea = c.areaSqm != null ? Number(c.areaSqm) : undefined;
          const stats = getCompartmentStats(tree, c.id, occupiedLocationIds);
          const areaSqm = dbArea ?? ext.areaSqm ?? stats.areaSqm;
          return rowFrom("compartment", c.id, c.code, c.name, c.createdAt, c.updatedAt, undefined, {
            warehouseType: c.storageType ?? ext.warehouseType,
            areaSqm,
            totalPallets: stats.totalPallets,
            availableAreaSqm:
              stats.totalPallets > 0 && areaSqm > 0
                ? Math.round((areaSqm * stats.availablePallets) / stats.totalPallets * 100) / 100
                : areaSqm,
            availablePallets: stats.availablePallets,
          });
        });
      }
    }
    return [];
  }

  if (level === "zone") {
    for (const r of tree) {
      for (const w of r.warehouses) {
        for (const c of w.compartments) {
          if (compartmentId && c.id !== compartmentId) continue;
          return c.zones.map((z) =>
            rowFrom("zone", z.id, z.code, z.zoneType, z.createdAt, z.updatedAt, undefined, {
              zoneType: z.zoneType,
              locationCount: z.locations.length,
            }),
          );
        }
      }
    }
    return [];
  }

  if (level === "location") {
    for (const r of tree) {
      for (const w of r.warehouses) {
        for (const c of w.compartments) {
          for (const z of c.zones) {
            if (zoneId && z.id !== zoneId) continue;
            return z.locations.map((loc) => {
              const locationShort = formatLocationShort(
                c.code,
                loc.aisle,
                loc.bay,
                loc.level,
                loc.code,
              );
              const locationStatus = getLocationStatusLabel(loc.isActive, loc.isLocked);
              const meta = getWarehouseMeta("location", loc.id);
              return rowFrom(
                "location",
                loc.id,
                loc.code,
                loc.code,
                loc.createdAt,
                loc.updatedAt,
                meta,
                {
                  locationShort,
                  locationStatus,
                  isActive: loc.isActive,
                  isLocked: loc.isLocked,
                  dbRemark: loc.remark ?? meta.remark,
                },
              );
            });
          }
        }
      }
    }
    return [];
  }

  if (level === "berth") {
    const list = warehouseId ? berths.filter((b) => b.warehouseId === warehouseId) : berths;
    return list.map((b) =>
      rowFrom("berth", b.id, b.code, b.name, b.createdAt, b.updatedAt),
    );
  }

  return [];
}
