import * as XLSX from "xlsx";
import type { DockBerth, OrgTreeRegion } from "./api";
import { getCompartmentExt, getOrgConfig } from "./warehouse-config-meta";
import { getCompartmentStats } from "./warehouse-stats";
import { getWarehouseMeta, loadWarehouseMetaMap, formatWarehouseTime } from "./warehouse-entry-meta";

export function exportAllWarehouseConfig(
  tree: OrgTreeRegion[],
  berths: DockBerth[],
  occupiedLocationIds: Set<string>,
) {
  const metaMap = loadWarehouseMetaMap();
  const regionRows: (string | number)[][] = [
    ["大区编码", "大区名称", "备注", "联系人", "职级", "联系方式", "客服人数", "现场人数", "叉车", "其他设备", "总面积(㎡)", "总托位", "可用面积(㎡)", "可用托位"],
  ];
  const warehouseRows: (string | number)[][] = [
    ["大区", "仓库编码", "仓库名称", "备注", "联系人", "职级", "联系方式", "客服人数", "现场人数", "叉车", "其他设备", "总面积(㎡)", "总托位", "可用面积(㎡)", "可用托位"],
  ];
  const compartmentRows: (string | number)[][] = [
    ["大区", "仓库", "仓间编码", "仓间名称", "仓库类型", "面积(㎡)", "托位", "可用面积(㎡)", "可用托位", "备注"],
  ];
  const zoneRows: (string | number)[][] = [
    ["大区", "仓库", "仓间", "库区类型", "备注"],
  ];
  const locationRows: (string | number)[][] = [
    ["大区", "仓库", "仓间", "库区类型", "库位编码"],
  ];
  const berthRows: (string | number)[][] = [
    ["仓库编码", "泊位编码", "泊位名称", "备注"],
  ];

  for (const r of tree) {
    const rMeta = metaMap[`region:${r.id}`] ?? getWarehouseMeta("region", r.id);
    const rCfg = getOrgConfig("region", r.id);
    let rArea = 0;
    let rPallets = 0;
    let rAvailArea = 0;
    let rAvailPallets = 0;
    for (const w of r.warehouses) {
      for (const c of w.compartments) {
        const s = getCompartmentStats(tree, c.id, occupiedLocationIds);
        rArea += s.areaSqm;
        rPallets += s.totalPallets;
        rAvailArea += s.availableAreaSqm;
        rAvailPallets += s.availablePallets;
      }
    }
    const contact = rCfg.contacts[0];
    regionRows.push([
      r.code,
      r.name,
      rMeta.remark ?? "",
      contact?.name ?? "",
      contact?.title ?? "",
      contact?.contact ?? "",
      rCfg.staffCustomerService,
      rCfg.staffOnSite,
      rCfg.forklifts.map((f) => `${f.name}:${f.count}`).join("; "),
      rCfg.otherEquipment.map((e) => `${e.name}:${e.count}`).join("; "),
      rArea,
      rPallets,
      rAvailArea,
      rAvailPallets,
    ]);

    for (const w of r.warehouses) {
      const wMeta = metaMap[`warehouse:${w.id}`] ?? getWarehouseMeta("warehouse", w.id);
      const wCfg = getOrgConfig("warehouse", w.id);
      let wArea = 0;
      let wPallets = 0;
      let wAvailArea = 0;
      let wAvailPallets = 0;
      for (const c of w.compartments) {
        const s = getCompartmentStats(tree, c.id, occupiedLocationIds);
        wArea += s.areaSqm;
        wPallets += s.totalPallets;
        wAvailArea += s.availableAreaSqm;
        wAvailPallets += s.availablePallets;
      }
      const wContact = wCfg.contacts[0];
      warehouseRows.push([
        r.name,
        w.code,
        w.name,
        wMeta.remark ?? "",
        wContact?.name ?? "",
        wContact?.title ?? "",
        wContact?.contact ?? "",
        wCfg.staffCustomerService,
        wCfg.staffOnSite,
        wCfg.forklifts.map((f) => `${f.name}:${f.count}`).join("; "),
        wCfg.otherEquipment.map((e) => `${e.name}:${e.count}`).join("; "),
        wArea,
        wPallets,
        wAvailArea,
        wAvailPallets,
      ]);

      for (const c of w.compartments) {
        const cMeta = metaMap[`compartment:${c.id}`] ?? getWarehouseMeta("compartment", c.id);
        const ext = getCompartmentExt(c.id);
        const s = getCompartmentStats(tree, c.id, occupiedLocationIds);
        compartmentRows.push([
          r.name,
          w.name,
          c.code,
          c.name,
          c.storageType ?? ext.warehouseType ?? "",
          s.areaSqm,
          s.totalPallets,
          s.availableAreaSqm,
          s.availablePallets,
          cMeta.remark ?? "",
        ]);
        for (const z of c.zones) {
          const zMeta = metaMap[`zone:${z.id}`] ?? getWarehouseMeta("zone", z.id);
          zoneRows.push([r.name, w.name, c.name, z.zoneType, zMeta.remark ?? ""]);
          for (const loc of z.locations) {
            locationRows.push([r.name, w.name, c.name, z.zoneType, loc.code]);
          }
        }
      }
    }
  }

  for (const b of berths) {
    const bMeta = metaMap[`berth:${b.id}`] ?? getWarehouseMeta("berth", b.id);
    const wh = tree.flatMap((r) => r.warehouses).find((w) => w.id === b.warehouseId);
    berthRows.push([wh?.code ?? "", b.code, b.name, bMeta.remark ?? ""]);
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(regionRows), "大区");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(warehouseRows), "仓库");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(compartmentRows), "仓间");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(zoneRows), "库区");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(locationRows), "库位");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(berthRows), "泊位");
  XLSX.writeFile(wb, `warehouse_all_config_${formatWarehouseTime(new Date().toISOString()).replace(/[/:]/g, "")}.xlsx`);
}
