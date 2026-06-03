import type { OrgTreeRegion } from "./api";
import { getCompartmentExt } from "./warehouse-config-meta";

export interface CompartmentStats {
  totalPallets: number;
  occupiedPallets: number;
  availablePallets: number;
  areaSqm: number;
  availableAreaSqm: number;
}

export function countCompartmentLocations(
  tree: OrgTreeRegion[],
  compartmentId: string,
): number {
  for (const r of tree) {
    for (const w of r.warehouses) {
      for (const c of w.compartments) {
        if (c.id !== compartmentId) continue;
        return c.zones.reduce((sum, z) => sum + z.locations.length, 0);
      }
    }
  }
  return 0;
}

export function countCompartmentOccupied(
  tree: OrgTreeRegion[],
  compartmentId: string,
  occupiedLocationIds: Set<string>,
): number {
  for (const r of tree) {
    for (const w of r.warehouses) {
      for (const c of w.compartments) {
        if (c.id !== compartmentId) continue;
        let count = 0;
        for (const z of c.zones) {
          for (const loc of z.locations) {
            if (occupiedLocationIds.has(loc.id)) count++;
          }
        }
        return count;
      }
    }
  }
  return 0;
}

export function getCompartmentStats(
  tree: OrgTreeRegion[],
  compartmentId: string,
  occupiedLocationIds: Set<string>,
): CompartmentStats {
  let dbArea: number | undefined;
  for (const r of tree) {
    for (const w of r.warehouses) {
      const c = w.compartments.find((x) => x.id === compartmentId);
      if (c) {
        dbArea = c.areaSqm != null ? Number(c.areaSqm) : undefined;
        break;
      }
    }
  }
  const ext = getCompartmentExt(compartmentId);
  const areaSqm = dbArea ?? ext.areaSqm ?? 0;
  const totalPallets = countCompartmentLocations(tree, compartmentId);
  const occupiedPallets = countCompartmentOccupied(tree, compartmentId, occupiedLocationIds);
  const availablePallets = Math.max(0, totalPallets - occupiedPallets);
  const availableAreaSqm =
    totalPallets > 0 && areaSqm > 0
      ? Math.round((areaSqm * availablePallets) / totalPallets * 100) / 100
      : areaSqm;
  return { totalPallets, occupiedPallets, availablePallets, areaSqm, availableAreaSqm };
}

export interface AreaSummary {
  totalAreaSqm: number;
  totalPallets: number;
  availableAreaSqm: number;
  availablePallets: number;
  compartmentCount: number;
}

export function summarizeWarehouseAreas(
  tree: OrgTreeRegion[],
  warehouseId: string,
  occupiedLocationIds: Set<string>,
): AreaSummary {
  let totalAreaSqm = 0;
  let totalPallets = 0;
  let availablePallets = 0;
  let availableAreaSqm = 0;
  let compartmentCount = 0;
  for (const r of tree) {
    for (const w of r.warehouses) {
      if (w.id !== warehouseId) continue;
      for (const c of w.compartments) {
        compartmentCount++;
        const s = getCompartmentStats(tree, c.id, occupiedLocationIds);
        totalAreaSqm += s.areaSqm;
        totalPallets += s.totalPallets;
        availablePallets += s.availablePallets;
        availableAreaSqm += s.availableAreaSqm;
      }
    }
  }
  return { totalAreaSqm, totalPallets, availableAreaSqm, availablePallets, compartmentCount };
}

export function summarizeRegionAreas(
  tree: OrgTreeRegion[],
  regionId: string,
  occupiedLocationIds: Set<string>,
): AreaSummary {
  let totalAreaSqm = 0;
  let totalPallets = 0;
  let availablePallets = 0;
  let availableAreaSqm = 0;
  let compartmentCount = 0;
  for (const r of tree) {
    if (r.id !== regionId) continue;
    for (const w of r.warehouses) {
      const s = summarizeWarehouseAreas(tree, w.id, occupiedLocationIds);
      totalAreaSqm += s.totalAreaSqm;
      totalPallets += s.totalPallets;
      availablePallets += s.availablePallets;
      availableAreaSqm += s.availableAreaSqm;
      compartmentCount += s.compartmentCount;
    }
  }
  return { totalAreaSqm, totalPallets, availableAreaSqm, availablePallets, compartmentCount };
}
