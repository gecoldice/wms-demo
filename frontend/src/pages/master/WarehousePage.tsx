import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Segmented,
  Select,
  Space,
  Table,
  Upload,
  message,
} from "antd";
import {
  DownOutlined,
  EditOutlined,
  MinusOutlined,
  PlusOutlined,
  SettingOutlined,
  UpOutlined,
} from "@ant-design/icons";
import type { UploadProps } from "antd";
import FlexTableHost from "../../components/FlexTableHost";
import ResizableSplit from "../../components/ResizableSplit";
import { useTableRowSelection } from "../../hooks/useTableRowSelection";
import { ExportButton, ImportButton, RefreshButton, TemplateButton, EnableButton, BlockButton } from "../../components/ActionIconButtons";
import { macaronColors } from "../../theme";
import { masterApi, type OrgTreeRegion } from "./api";
import { collectDetailRows, type WarehouseDetailRow, type WarehouseSelection } from "./warehouse-detail";
import { touchWarehouseMeta, deleteWarehouseMeta, getWarehouseMeta } from "./warehouse-entry-meta";
import {
  WAREHOUSE_DETAIL_TITLES,
  WAREHOUSE_TYPES,
  ZONE_TYPES,
  warehouseDetailColumns,
  type WarehouseNavLevel,
} from "./warehouse-constants";
import { getOrgConfig, saveOrgConfig, getCompartmentExt, saveCompartmentExt } from "./warehouse-config-meta";
import { summarizeRegionAreas, summarizeWarehouseAreas } from "./warehouse-stats";
import { exportAllWarehouseConfig } from "./warehouse-export";
import {
  downloadLocationImportTemplateExcel,
  parseLocationImportCodes,
} from "./warehouse-location-import";
import { locationStatusToFields } from "./warehouse-location-utils";
import WarehouseConfigModal from "./WarehouseConfigModal";

type AddKind = WarehouseNavLevel;

interface NavCtx {
  regionId?: string;
  warehouseId?: string;
  compartmentId?: string;
  zoneId?: string;
  locationId?: string;
}

function findEntityId(
  tree: OrgTreeRegion[],
  berths: Awaited<ReturnType<typeof masterApi.listDockBerths>>["data"],
  level: AddKind,
  code: string,
): string {
  if (level === "berth") return berths.find((b) => b.code === code)?.id ?? "";
  for (const r of tree) {
    if (level === "region" && r.code === code) return r.id;
    for (const w of r.warehouses) {
      if (level === "warehouse" && w.code === code) return w.id;
      for (const c of w.compartments) {
        if (level === "compartment" && c.code === code) return c.id;
        for (const z of c.zones) {
          if (level === "zone" && z.zoneType === code) return z.id;
          for (const loc of z.locations) {
            if (level === "location" && loc.code === code) return loc.id;
          }
        }
      }
    }
  }
  return "";
}

export default function WarehousePage() {
  const [tree, setTree] = useState<OrgTreeRegion[]>([]);
  const [berths, setBerths] = useState<Awaited<ReturnType<typeof masterApi.listDockBerths>>["data"]>([]);
  const [occupiedLocationIds, setOccupiedLocationIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [configModalLevel, setConfigModalLevel] = useState<"region" | "warehouse">("region");
  const [configModalId, setConfigModalId] = useState("");

  const [selection, setSelection] = useState<WarehouseSelection | null>(null);
  const [detailLevel, setDetailLevel] = useState<WarehouseNavLevel>("region");
  const [selectedRowKey, setSelectedRowKey] = useState<string | null>(null);

  const [expandedRegion, setExpandedRegion] = useState<string | null>(null);
  const [expandedWarehouse, setExpandedWarehouse] = useState<string | null>(null);
  const [expandedCompartment, setExpandedCompartment] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [modalKind, setModalKind] = useState<AddKind>("region");
  const [modalCtx, setModalCtx] = useState<NavCtx>({});
  const [editingRow, setEditingRow] = useState<WarehouseDetailRow | null>(null);
  const [form] = Form.useForm();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [treeRes, berthRes] = await Promise.all([
        masterApi.getOrgTree(),
        masterApi.listDockBerths(),
      ]);
      setTree(treeRes.data);
      setBerths(berthRes.data);
      try {
        const occupiedRes = await masterApi.listOccupiedLocationIds();
        setOccupiedLocationIds(new Set(occupiedRes.data));
      } catch {
        setOccupiedLocationIds(new Set());
      }
    } catch (e) {
      message.error(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeDetailLevel = detailLevel;
  const detailSelection = useMemo((): WarehouseSelection | null => {
    if (!selection) return null;
    return { ...selection, level: activeDetailLevel };
  }, [selection, activeDetailLevel]);

  const detailRows = useMemo(
    () => collectDetailRows(tree, berths, detailSelection, occupiedLocationIds),
    [tree, berths, detailSelection, occupiedLocationIds],
  );

  const {
    selectedRowKeys: locationSelectedKeys,
    rowSelection: locationRowSelection,
    clearSelection: clearLocationSelection,
    handleRowClick: handleLocationRowClick,
  } = useTableRowSelection(detailRows, (row) => row.rowKey);

  const tableColumns = useMemo(() => {
    const cols = warehouseDetailColumns(activeDetailLevel);
    if (activeDetailLevel !== "location") return cols;
    return cols.map((col) => {
      if (col.dataIndex !== "locationStatus") return col;
      return {
        ...col,
        render: (status: string) =>
          status === "block" ? (
            <span style={{ color: "#ff4d4f" }}>block</span>
          ) : (
            "启用"
          ),
      };
    });
  }, [activeDetailLevel]);

  useEffect(() => {
    if (activeDetailLevel === "location") {
      clearLocationSelection();
    }
  }, [selection?.zoneId, activeDetailLevel, clearLocationSelection]);

  useEffect(() => {
    if (activeDetailLevel === "location") return;
    if (!selection || detailRows.length === 0) {
      setSelectedRowKey(null);
      return;
    }
    const ctxId =
      selection.level === "region"
        ? selection.regionId
        : selection.level === "warehouse"
          ? selection.warehouseId
          : selection.level === "compartment"
            ? selection.compartmentId
            : selection.level === "zone"
              ? selection.zoneId
              : undefined;
    const match = ctxId ? detailRows.find((r) => r.id === ctxId) : undefined;
    if (match) {
      setSelectedRowKey(match.rowKey);
    } else if (detailRows.length === 1) {
      setSelectedRowKey(detailRows[0].rowKey);
    }
  }, [selection, detailRows, activeDetailLevel]);

  function selectNode(level: WarehouseNavLevel, ctx: NavCtx) {
    setSelection({ level, ...ctx });
    setDetailLevel(level);
    setSelectedRowKey(null);
  }

  function handleRegionClick(regionId: string) {
    if (selection?.regionId === regionId && selection.level === "region") {
      setSelection(null);
      return;
    }
    selectNode("region", { regionId });
    setExpandedRegion(regionId);
  }

  function handleWarehouseClick(regionId: string, warehouseId: string) {
    selectNode("warehouse", { regionId, warehouseId });
    setExpandedRegion(regionId);
    setExpandedWarehouse(`${regionId}|${warehouseId}`);
  }

  function handleCompartmentClick(regionId: string, warehouseId: string, compartmentId: string) {
    selectNode("compartment", { regionId, warehouseId, compartmentId });
    setExpandedRegion(regionId);
    setExpandedWarehouse(`${regionId}|${warehouseId}`);
    setExpandedCompartment(`${regionId}|${warehouseId}|${compartmentId}`);
  }

  function handleZoneClick(
    regionId: string,
    warehouseId: string,
    compartmentId: string,
    zoneId: string,
  ) {
    selectNode("location", { regionId, warehouseId, compartmentId, zoneId });
    setExpandedRegion(regionId);
    setExpandedWarehouse(`${regionId}|${warehouseId}`);
    setExpandedCompartment(`${regionId}|${warehouseId}|${compartmentId}`);
  }

  function getLocationImportCtx() {
    if (!selection?.regionId || !selection?.warehouseId) return undefined;
    for (const r of tree) {
      if (r.id !== selection.regionId) continue;
      for (const w of r.warehouses) {
        if (w.id === selection.warehouseId) {
          return { regionCode: r.code, warehouseCode: w.code };
        }
      }
    }
    return undefined;
  }

  function openAdd(kind: AddKind, ctx: NavCtx = {}) {
    setModalMode("add");
    setModalKind(kind);
    setModalCtx(ctx);
    setEditingRow(null);
    form.resetFields();
    if (kind === "zone") form.setFieldValue("zoneType", "存储区");
    setModalOpen(true);
  }

  function openEdit(row: WarehouseDetailRow) {
    setModalMode("edit");
    setModalKind(row.level);
    setEditingRow(row);
    const meta = getWarehouseMeta(row.level, row.id);
    const ext = row.level === "compartment" ? getCompartmentExt(row.id) : {};
    form.setFieldsValue({
      code: row.code,
      name: row.level === "location" ? row.code : row.name,
      remark: row.remark ?? meta.remark ?? "",
      zoneType: row.zoneType,
      warehouseType: row.warehouseType ?? ext.warehouseType,
      areaSqm: row.areaSqm ?? ext.areaSqm,
      locationStatus: row.locationStatus ?? "启用",
    });
    setModalOpen(true);
  }

  async function handleDelete(row: WarehouseDetailRow) {
    try {
      switch (row.level) {
        case "region":
          await masterApi.deleteRegion(row.id);
          break;
        case "warehouse":
          await masterApi.deleteWarehouse(row.id);
          break;
        case "compartment":
          await masterApi.deleteCompartment(row.id);
          break;
        case "zone":
          await masterApi.deleteZone(row.id);
          break;
        case "location":
          await masterApi.deleteLocation(row.id);
          break;
        case "berth":
          message.warning("泊位删除接口暂未开放");
          return;
      }
      deleteWarehouseMeta(row.level, row.id);
      message.success("已删除");
      setSelectedRowKey(null);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  async function handleSubmit() {
    const v = await form.validateFields();
    try {
      if (modalMode === "add") {
        switch (modalKind) {
          case "region":
            await masterApi.createRegion({ code: v.code.trim(), name: v.name.trim() });
            break;
          case "warehouse":
            await masterApi.createWarehouse({
              regionId: modalCtx.regionId!,
              code: v.code.trim(),
              name: v.name.trim(),
            });
            break;
          case "compartment":
            await masterApi.createCompartment({
              warehouseId: modalCtx.warehouseId!,
              code: v.code.trim(),
              name: v.name.trim(),
              storageType: v.warehouseType,
              areaSqm: v.areaSqm,
            });
            break;
          case "zone":
            await masterApi.createZone({
              compartmentId: modalCtx.compartmentId!,
              zoneType: v.zoneType,
            });
            break;
          case "location":
            await masterApi.createLocation({
              zoneId: modalCtx.zoneId!,
              compartmentId: modalCtx.compartmentId!,
              code: v.code.trim(),
              remark: v.remark?.trim(),
            });
            break;
          case "berth":
            await masterApi.createDockBerth({
              warehouseId: modalCtx.warehouseId!,
              code: v.code.trim(),
              name: v.name.trim(),
            });
            break;
        }
        message.success("创建成功");
        const [treeRes, berthRes] = await Promise.all([
          masterApi.getOrgTree(),
          masterApi.listDockBerths(),
        ]);
        setTree(treeRes.data);
        setBerths(berthRes.data);
        try {
          const occupiedRes = await masterApi.listOccupiedLocationIds();
          setOccupiedLocationIds(new Set(occupiedRes.data));
        } catch {
          setOccupiedLocationIds(new Set());
        }
        const lookupKey =
          modalKind === "zone" ? v.zoneType?.trim() : v.code?.trim();
        if (v.remark?.trim() || lookupKey) {
          const newId = findEntityId(treeRes.data, berthRes.data, modalKind, lookupKey ?? "");
          if (newId) {
            touchWarehouseMeta(
              modalKind,
              newId,
              {
                remark: v.remark?.trim(),
              },
              true,
            );
            if (modalKind === "compartment" && (v.warehouseType || v.areaSqm != null)) {
              saveCompartmentExt(newId, {
                warehouseType: v.warehouseType,
                areaSqm: v.areaSqm,
              });
            }
          }
        }
      } else if (editingRow) {
        switch (editingRow.level) {
          case "region":
            await masterApi.updateRegion(editingRow.id, { name: v.name.trim() });
            break;
          case "warehouse":
            await masterApi.updateWarehouse(editingRow.id, { name: v.name.trim() });
            break;
          case "compartment":
            await masterApi.updateCompartment(editingRow.id, {
              name: v.name.trim(),
              storageType: v.warehouseType,
              areaSqm: v.areaSqm,
            });
            saveCompartmentExt(editingRow.id, {
              warehouseType: v.warehouseType,
              areaSqm: v.areaSqm,
            });
            break;
          case "zone":
            await masterApi.updateZone(editingRow.id, {
              zoneType: v.zoneType,
            });
            break;
          case "location": {
            const statusFields = locationStatusToFields(v.locationStatus ?? "启用");
            await masterApi.updateLocation(editingRow.id, {
              remark: v.remark?.trim(),
              ...statusFields,
            });
            break;
          }
          case "berth":
            message.warning("泊位编辑接口暂未开放");
            return;
        }
        touchWarehouseMeta(editingRow.level, editingRow.id, {
          remark: v.remark?.trim(),
        });
        message.success("已保存");
      }
      setModalOpen(false);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  function exportAllConfig() {
    if (!tree.length) {
      message.warning("无数据可导出");
      return;
    }
    exportAllWarehouseConfig(tree, berths, occupiedLocationIds);
    message.success("已导出全部仓库配置");
  }

  async function importLocationsFromFile(file: File) {
    const zoneId = selection?.zoneId;
    const compartmentId = selection?.compartmentId;
    if (!zoneId || !compartmentId) {
      message.warning("请先选择库区");
      return;
    }
    const codes = await parseLocationImportCodes(file, getLocationImportCtx());
    if (!codes.length) {
      message.warning("未解析到有效库位编码");
      return;
    }
    try {
      const res = await masterApi.bulkCreateLocations({ zoneId, compartmentId, codes });
      message.success(`成功导入 ${res.data.created} 个库位`);
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  function openConfigModal(level: "region" | "warehouse", id: string) {
    setConfigModalLevel(level);
    setConfigModalId(id);
    setConfigModalOpen(true);
  }

  function viewZoneLocations(row: WarehouseDetailRow) {
    if (!selection?.regionId || !selection.warehouseId || !selection.compartmentId) return;
    selectNode("location", {
      regionId: selection.regionId,
      warehouseId: selection.warehouseId,
      compartmentId: selection.compartmentId,
      zoneId: row.id,
    });
  }

  function renderLocationPanelExtra() {
    if (activeDetailLevel !== "location" || !selection?.zoneId) return null;
    return (
      <Space size={2}>
        <Upload {...locationImportProps}>
          <ImportButton title="导入库位" />
        </Upload>
        <TemplateButton title="下载导入模板" onClick={downloadLocationImportTemplateExcel} />
        <EnableButton
          title="批量启用"
          disabled={!locationSelectedKeys.length}
          onClick={() => batchUpdateLocationStatus("启用")}
        />
        <BlockButton
          title="批量 block"
          disabled={!locationSelectedKeys.length}
          onClick={() => batchUpdateLocationStatus("block")}
        />
      </Space>
    );
  }

  async function batchUpdateLocationStatus(status: "启用" | "block") {
    if (!locationSelectedKeys.length) {
      message.warning("请先选择库位");
      return;
    }
    const ids = detailRows
      .filter((r) => locationSelectedKeys.includes(r.rowKey))
      .map((r) => r.id);
    const fields = locationStatusToFields(status);
    try {
      await Promise.all(ids.map((id) => masterApi.updateLocation(id, fields)));
      message.success(`已将 ${ids.length} 个库位设为「${status}」`);
      clearLocationSelection();
      load();
    } catch (e) {
      message.error(String(e));
    }
  }

  const locationImportProps: UploadProps = {
    accept: ".csv,.txt,.xlsx,.xls",
    showUploadList: false,
    beforeUpload: async (file) => {
      await importLocationsFromFile(file);
      return false;
    },
  };

  function renderToolbar() {
    const kind: AddKind =
      detailLevel === "berth"
        ? "berth"
        : !selection?.regionId
          ? "region"
          : !selection.warehouseId
            ? "warehouse"
            : !selection.compartmentId
              ? "compartment"
              : !selection.zoneId
                ? "zone"
                : "location";

    const selectedRow =
      activeDetailLevel === "location"
        ? locationSelectedKeys.length === 1
          ? detailRows.find((r) => r.rowKey === locationSelectedKeys[0]) ?? null
          : null
        : detailRows.find((r) => r.rowKey === selectedRowKey) ?? null;

    return (
      <Space size={2} onClick={(e) => e.stopPropagation()}>
        <Button
          type="text"
          size="small"
          icon={<PlusOutlined />}
          title="新建"
          onClick={() => openAdd(kind, {
            regionId: selection?.regionId,
            warehouseId: selection?.warehouseId,
            compartmentId: selection?.compartmentId,
            zoneId: selection?.zoneId,
          })}
        />
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          title="编辑"
          disabled={!selectedRow}
          onClick={() => selectedRow && openEdit(selectedRow)}
        />
        {activeDetailLevel === "zone" && selectedRow && (
          <Button type="text" size="small" title="库位管理" onClick={() => viewZoneLocations(selectedRow)}>
            库位
          </Button>
        )}
        <Popconfirm
          title="确认删除？"
          disabled={!selectedRow}
          onConfirm={() => selectedRow && handleDelete(selectedRow)}
        >
          <Button
            type="text"
            size="small"
            icon={<MinusOutlined />}
            title="删除"
            danger
            disabled={!selectedRow}
          />
        </Popconfirm>
      </Space>
    );
  }

  function toggle(e: MouseEvent, setter: (v: string | null) => void, key: string, current: string | null) {
    e.stopPropagation();
    setter(current === key ? null : key);
  }

  function renderTree() {
    return (
      <div className="unit-tree">
        {tree.map((region) => {
          const rSelected = selection?.regionId === region.id && selection.level === "region";
          const rExpanded = expandedRegion === region.id;
          return (
            <div key={region.id} className="unit-tree-group">
              <div
                className={`unit-tree-category${rSelected ? " active" : ""}`}
                onClick={() => handleRegionClick(region.id)}
              >
                <Radio checked={rSelected} className="unit-tree-category-radio" />
                <span className="unit-tree-category-label">{region.name}</span>
                <Button
                  type="text"
                  size="small"
                  className="unit-tree-toggle"
                  icon={rExpanded ? <UpOutlined /> : <DownOutlined />}
                  onClick={(e) => toggle(e, setExpandedRegion, region.id, expandedRegion)}
                />
              </div>
              {rExpanded && (
                <div className="unit-tree-subs">
                  {region.warehouses.map((wh) => {
                    const wKey = `${region.id}|${wh.id}`;
                    const wSelected =
                      selection?.warehouseId === wh.id && selection.level === "warehouse";
                    const wExpanded = expandedWarehouse === wKey;
                    return (
                      <div key={wh.id} className="unit-tree-group">
                        <div
                          className={`unit-tree-sub${wSelected ? " active" : ""}`}
                          style={{ paddingLeft: 28 }}
                          onClick={() => handleWarehouseClick(region.id, wh.id)}
                        >
                          <span style={{ flex: 1 }}>{wh.name}</span>
                          <Button
                            type="text"
                            size="small"
                            className="unit-tree-toggle"
                            icon={wExpanded ? <UpOutlined /> : <DownOutlined />}
                            onClick={(e) => toggle(e, setExpandedWarehouse, wKey, expandedWarehouse)}
                          />
                        </div>
                        {wExpanded && (
                          <div className="unit-tree-subs">
                            {wh.compartments.map((comp) => {
                              const cKey = `${region.id}|${wh.id}|${comp.id}`;
                              const cSelected =
                                selection?.compartmentId === comp.id &&
                                selection.level === "compartment";
                              const cExpanded = expandedCompartment === cKey;
                              return (
                                <div key={comp.id} className="unit-tree-group">
                                  <div
                                    className={`unit-tree-sub${cSelected ? " active" : ""}`}
                                    style={{ paddingLeft: 44 }}
                                    onClick={() =>
                                      handleCompartmentClick(region.id, wh.id, comp.id)
                                    }
                                  >
                                    <span style={{ flex: 1 }}>{comp.name}</span>
                                    <Button
                                      type="text"
                                      size="small"
                                      className="unit-tree-toggle"
                                      icon={cExpanded ? <UpOutlined /> : <DownOutlined />}
                                      onClick={(e) =>
                                        toggle(e, setExpandedCompartment, cKey, expandedCompartment)
                                      }
                                    />
                                  </div>
                                  {cExpanded && (
                                    <div className="unit-tree-subs">
                                      {comp.zones.map((zone) => {
                                        const zSelected =
                                          selection?.zoneId === zone.id && selection.level === "zone";
                                        return (
                                          <div
                                            key={zone.id}
                                            className={`unit-tree-sub${zSelected ? " active" : ""}`}
                                            style={{ paddingLeft: 60 }}
                                            onClick={() =>
                                              handleZoneClick(
                                                region.id,
                                                wh.id,
                                                comp.id,
                                                zone.id,
                                              )
                                            }
                                          >
                                            <span style={{ flex: 1 }}>{zone.zoneType}</span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const modalTitles: Record<AddKind, string> = {
    region: "新建仓库大区",
    warehouse: "新建仓库",
    compartment: "新建仓间",
    zone: "新建库区",
    location: "新建库位",
    berth: "新建泊位",
  };

  const editTitles: Record<AddKind, string> = {
    region: "编辑仓库大区",
    warehouse: "编辑仓库",
    compartment: "编辑仓间",
    zone: "编辑库区",
    location: "编辑库位",
    berth: "编辑泊位",
  };

  const showBerthSwitch =
    selection?.warehouseId &&
    (selection.level === "warehouse" || detailLevel === "berth");

  const showConfigButton =
    selection &&
    ((selection.level === "region" && selection.regionId) ||
      (selection.level === "warehouse" && selection.warehouseId));

  const configModalAreaSummary = useMemo(() => {
    if (!configModalOpen || !configModalId) return undefined;
    return configModalLevel === "region"
      ? summarizeRegionAreas(tree, configModalId, occupiedLocationIds)
      : summarizeWarehouseAreas(tree, configModalId, occupiedLocationIds);
  }, [configModalOpen, configModalId, configModalLevel, tree, occupiedLocationIds]);

  return (
    <div className="sku-page">
      <div className="sku-query-toolbar">
        <div className="sku-query-toolbar-left">
          <span className="sku-query-toolbar-title">仓库</span>
        </div>
        <Space wrap size={8}>
          <RefreshButton title="刷新" onClick={load} loading={loading} />
          <ExportButton title="导出全部配置" onClick={exportAllConfig} />
        </Space>
      </div>

      <div className="sku-work-area">
        <ResizableSplit
          className="resizable-split-fill"
          defaultLeftPct={30}
          minLeftPx={240}
          minRightPx={400}
          left={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title="仓库导航"
              size="small"
              extra={renderToolbar()}
              styles={{
                body: {
                  padding: "8px 12px",
                  flex: 1,
                  minHeight: 0,
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                },
              }}
            >
              <div className="unit-nav-layout">
                <div className="unit-category-list">{renderTree()}</div>
              </div>
            </Card>
          }
          right={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title={WAREHOUSE_DETAIL_TITLES[activeDetailLevel]}
              size="small"
              extra={
                <Space size={4}>
                  {renderLocationPanelExtra()}
                  {showConfigButton && (
                    <Button
                      type="link"
                      size="small"
                      icon={<SettingOutlined />}
                      onClick={() => {
                        if (selection?.level === "region" && selection.regionId) {
                          openConfigModal("region", selection.regionId);
                        } else if (selection?.warehouseId) {
                          openConfigModal("warehouse", selection.warehouseId);
                        }
                      }}
                    >
                      配置信息
                    </Button>
                  )}
                  {showBerthSwitch ? (
                    <Segmented
                      size="small"
                      value={activeDetailLevel === "berth" ? "berth" : "warehouse"}
                      options={[
                        { label: "仓库", value: "warehouse" },
                        { label: "泊位", value: "berth" },
                      ]}
                      onChange={(v) =>
                        setDetailLevel(v === "berth" ? "berth" : "warehouse")
                      }
                    />
                  ) : null}
                </Space>
              }
              styles={{
                body: {
                  padding: "8px 12px",
                  flex: 1,
                  minHeight: 0,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                },
              }}
            >
              {!selection ? (
                <div className="sku-empty-hint">请在左侧选择仓库导航节点，查看对应层级明细。</div>
              ) : (
                <FlexTableHost>
                  {(scrollY) => (
                    <Table<WarehouseDetailRow>
                      rowKey="rowKey"
                      size="small"
                      loading={loading}
                      dataSource={detailRows}
                      pagination={{ pageSize: 50, size: "small", showSizeChanger: true }}
                      scroll={{ x: "max-content", y: scrollY }}
                      columns={tableColumns}
                      rowSelection={
                        activeDetailLevel === "location"
                          ? locationRowSelection
                          : {
                              type: "radio",
                              selectedRowKeys: selectedRowKey ? [selectedRowKey] : [],
                              onChange: (keys) => setSelectedRowKey((keys[0] as string) ?? null),
                            }
                      }
                      onRow={(row) => ({
                        onClick: (e) => {
                          if (activeDetailLevel === "location") {
                            handleLocationRowClick(row, e);
                          } else {
                            setSelectedRowKey(row.rowKey);
                          }
                        },
                        onDoubleClick: () => openEdit(row),
                        style: {
                          cursor: "pointer",
                          background:
                            activeDetailLevel === "location"
                              ? locationSelectedKeys.includes(row.rowKey)
                                ? macaronColors.selectedRow
                                : undefined
                              : selectedRowKey === row.rowKey
                                ? macaronColors.selectedRow
                                : undefined,
                        },
                      })}
                    />
                  )}
                </FlexTableHost>
              )}
            </Card>
          }
        />
      </div>

      <Modal
        title={modalMode === "add" ? modalTitles[modalKind] : editTitles[modalKind]}
        open={modalOpen}
        onOk={handleSubmit}
        onCancel={() => setModalOpen(false)}
        destroyOnClose
        okText="确定"
        cancelText="取消"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
          {modalKind !== "zone" && (
            <Form.Item
              name="code"
              label={
                modalKind === "region"
                  ? "仓库大区编码"
                  : modalKind === "warehouse"
                    ? "仓库编码"
                    : modalKind === "compartment"
                      ? "仓间编码"
                      : modalKind === "location"
                        ? "库位编码"
                        : "泊位编码"
              }
              rules={[{ required: modalMode === "add", message: "请输入编码" }]}
            >
              <Input disabled={modalMode === "edit"} placeholder="人工编码，保存后不可修改" />
            </Form.Item>
          )}
          {modalKind !== "zone" && modalKind !== "location" && (
            <Form.Item
              name="name"
              label={
                modalKind === "region"
                  ? "仓库大区名称"
                  : modalKind === "warehouse"
                    ? "仓库名称"
                    : modalKind === "compartment"
                      ? "仓间名称"
                      : "泊位名称"
              }
              rules={[{ required: true, message: "请输入名称" }]}
            >
              <Input />
            </Form.Item>
          )}
          {modalKind === "zone" && (
            <Form.Item name="zoneType" label="库区类型" rules={[{ required: true, message: "请选择库区类型" }]}>
              <Select options={ZONE_TYPES.map((t) => ({ value: t, label: t }))} />
            </Form.Item>
          )}
          {modalKind === "compartment" && (
            <>
              <Form.Item name="warehouseType" label="仓库类型">
                <Select allowClear options={WAREHOUSE_TYPES.map((t) => ({ value: t, label: t }))} />
              </Form.Item>
              <Form.Item name="areaSqm" label="面积(㎡)">
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </>
          )}
          <Form.Item name="remark" label="备注">
            <Input placeholder={modalKind === "location" ? "如：贵重品（与 SKU 属性联动）" : undefined} />
          </Form.Item>
          {modalKind === "location" && modalMode === "edit" && (
            <Form.Item name="locationStatus" label="状态">
              <Select
                options={[
                  { value: "启用", label: "启用" },
                  { value: "block", label: "block" },
                ]}
              />
            </Form.Item>
          )}
        </Form>
      </Modal>

      <WarehouseConfigModal
        open={configModalOpen}
        title={configModalLevel === "region" ? "大区配置信息" : "仓库配置信息"}
        config={getOrgConfig(configModalLevel, configModalId)}
        areaSummary={configModalAreaSummary}
        onSave={(cfg) => saveOrgConfig(configModalLevel, configModalId, cfg)}
        onClose={() => setConfigModalOpen(false)}
      />
    </div>
  );
}
