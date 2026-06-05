import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Card, Space, Table, Upload, message } from "antd";
import { EditOutlined } from "@ant-design/icons";
import type { UploadProps } from "antd";
import FlexTableHost from "../../components/FlexTableHost";
import ResizableSplit from "../../components/ResizableSplit";
import { ExportButton, ImportButton, TemplateButton } from "../../components/ActionIconButtons";
import { masterApi, type Sku } from "./api";
import StatusCategoryPanel, { type StatusCategoryPanelRef } from "./StatusCategoryPanel";
import {
  DEFAULT_STATUS_CATEGORIES,
  initStatusCategoryCodes,
  l2DirKey,
  l3BucketKey,
  loadCustomL1,
  loadCustomL2,
  loadCustomL3,
  loadHiddenL1,
  loadHiddenL2,
  loadL1LabelOverrides,
  loadL2LabelOverrides,
  loadL3LabelOverrides,
  makeCustomL1Key,
  makeCustomL2Key,
  makeCustomL3Key,
  persistCustomL1,
  persistCustomL2,
  persistCustomL3,
  type StatusL1Def,
  type StatusL2Def,
  type StatusL3Def,
} from "./status-category-constants";
import {
  buildStatusCategoryDetailRowsFromStorage,
  STATUS_DETAIL_COLUMNS,
  TEMPERATURE_DETAIL_COLUMNS,
  type StatusDetailRow,
} from "./status-detail-rows";
import { TEMPERATURE_L1_KEY, isTemperatureCategory } from "./status-temperature";

export default function StatusCategoryPage() {
  const [skus, setSkus] = useState<Sku[]>([]);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [detailSelectedKey, setDetailSelectedKey] = useState<string | null>(null);
  const [selectedL1Key, setSelectedL1Key] = useState<string | null>(null);
  const statusPanelRef = useRef<StatusCategoryPanelRef>(null);

  const bumpCatalog = useCallback(() => setCatalogRevision((v) => v + 1), []);

  const allDetailRows = useMemo(
    () => buildStatusCategoryDetailRowsFromStorage(),
    [catalogRevision],
  );

  const filteredDetailRows = useMemo(() => {
    if (!selectedL1Key) return [];
    return allDetailRows.filter(
      (r) => r.level === 2 && r.dirKey.startsWith(`${selectedL1Key}:`),
    );
  }, [allDetailRows, selectedL1Key]);

  const selectedL1Label = useMemo(() => {
    if (!selectedL1Key) return "";
    const l1o = loadL1LabelOverrides();
    if (l1o[selectedL1Key]) return l1o[selectedL1Key];
    const custom = loadCustomL1();
    return (
      custom.find((c) => c.key === selectedL1Key)?.label ??
      DEFAULT_STATUS_CATEGORIES.find((c) => c.key === selectedL1Key)?.label ??
      selectedL1Key
    );
  }, [selectedL1Key, catalogRevision]);

  const openEditDetailRow = useCallback((row: StatusDetailRow) => {
    statusPanelRef.current?.openEditDetailRow(row);
  }, []);

  const detailColumns = useMemo(() => {
    const baseCols =
      selectedL1Key === TEMPERATURE_L1_KEY ? TEMPERATURE_DETAIL_COLUMNS : STATUS_DETAIL_COLUMNS;
    return baseCols.map((col) =>
      col.dataIndex === "nameCn"
        ? {
            ...col,
            render: (text: string, row: StatusDetailRow) => (
              <span
                className="category-detail-name-cell"
                style={{ cursor: "pointer" }}
                title="双击编辑"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  openEditDetailRow(row);
                }}
              >
                {text}
              </span>
            ),
          }
        : col,
    );
  }, [openEditDetailRow, selectedL1Key]);

  const openEditSelectedDetailRow = useCallback(() => {
    const row = filteredDetailRows.find((r) => r.rowKey === detailSelectedKey);
    if (!row) {
      message.warning("请先选择一行");
      return;
    }
    openEditDetailRow(row);
  }, [filteredDetailRows, detailSelectedKey, openEditDetailRow]);

  useEffect(() => {
    masterApi.listSkus().then((res) => setSkus(res.data)).catch(() => setSkus([]));
  }, []);

  useEffect(() => {
    setDetailSelectedKey(null);
  }, [selectedL1Key]);

  function downloadTemplate() {
    const codeMap = initStatusCategoryCodes(loadCustomL1(), loadCustomL2(), loadCustomL3());
    const header = ["状态编码", "一级分类", "二级分类", "三级分类"];
    const lines = DEFAULT_STATUS_CATEGORIES.flatMap((l1) =>
      l1.children.map((l2) => {
        const codeL1 = codeMap[l1.key] ?? "";
        const codeL2 = codeMap[l2DirKey(l1.key, l2.key)] ?? "";
        return [codeL1, l1.label, l2.label, ""].map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",");
      }),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "status_category_template.csv";
    a.click();
  }

  async function importCategories(file: File) {
    const text = (await file.text()).replace(/^\uFEFF/, "");
    const rows = text.split(/\r?\n/).filter(Boolean);
    if (rows.length < 2) {
      message.error("文件无有效数据");
      return;
    }
    let added = 0;
    const nextCustomL1: StatusL1Def[] = [...loadCustomL1()];
    const nextCustomL2: Record<string, StatusL2Def[]> = { ...loadCustomL2() };
    const nextCustomL3: Record<string, StatusL3Def[]> = { ...loadCustomL3() };
    for (const line of rows.slice(1)) {
      const cols =
        line.match(/("([^"]|"")*"|[^,]+)/g)?.map((c) =>
          c.replace(/^"|"$/g, "").replace(/""/g, '"').trim(),
        ) ?? [];
      const [, l1Label, l2Label, l3Label] = cols;
      if (!l1Label?.trim()) continue;
      let l1 = [...DEFAULT_STATUS_CATEGORIES, ...nextCustomL1].find((c) => c.label === l1Label.trim());
      if (!l1) {
        const key = makeCustomL1Key(l1Label);
        l1 = { key, label: l1Label.trim(), children: [] };
        nextCustomL1.push(l1);
        nextCustomL2[key] = [];
        added++;
      }
      let l2Key: string | undefined;
      if (l2Label?.trim()) {
        const subs = [
          ...(DEFAULT_STATUS_CATEGORIES.find((c) => c.key === l1!.key)?.children ?? []),
          ...(nextCustomL2[l1.key] ?? []),
        ];
        let l2 = subs.find((s) => s.label === l2Label.trim());
        if (!l2) {
          const key = makeCustomL2Key(l2Label);
          l2 = { key, label: l2Label.trim() };
          nextCustomL2[l1.key] = [...(nextCustomL2[l1.key] ?? []), l2];
          added++;
        }
        l2Key = l2.key;
      }
      if (l3Label?.trim() && l2Key) {
        const bucket = l3BucketKey(l1.key, l2Key);
        const l3List = nextCustomL3[bucket] ?? [];
        if (!l3List.some((s) => s.label === l3Label.trim())) {
          nextCustomL3[bucket] = [...l3List, { key: makeCustomL3Key(l3Label), label: l3Label.trim() }];
          added++;
        }
      }
    }
    persistCustomL1(nextCustomL1);
    persistCustomL2(nextCustomL2);
    persistCustomL3(nextCustomL3);
    initStatusCategoryCodes(nextCustomL1, nextCustomL2, nextCustomL3);
    bumpCatalog();
    message.success(`导入完成，新增 ${added} 项`);
  }

  const importProps: UploadProps = {
    accept: ".csv,.txt",
    showUploadList: false,
    beforeUpload: async (file) => {
      await importCategories(file);
      return false;
    },
  };

  function exportCategoryCsv() {
    const hiddenL1 = loadHiddenL1();
    const hiddenL2 = loadHiddenL2();
    const customL1 = loadCustomL1();
    const customL2 = loadCustomL2();
    const customL3 = loadCustomL3();
    const l1o = loadL1LabelOverrides();
    const l2o = loadL2LabelOverrides();
    const l3o = loadL3LabelOverrides();
    const codeMap = initStatusCategoryCodes(customL1, customL2, customL3);

    const allL1 = [
      ...DEFAULT_STATUS_CATEGORIES.filter((c) => !hiddenL1.has(c.key)),
      ...customL1.filter((c) => !hiddenL1.has(c.key)),
    ];

    const getL1 = (key: string) =>
      l1o[key] ?? allL1.find((x) => x.key === key)?.label ?? key;
    const subs = (l1Key: string) => {
      const builtin = DEFAULT_STATUS_CATEGORIES.find((c) => c.key === l1Key)?.children ?? [];
      const custom = customL2[l1Key] ?? [];
      return [
        ...builtin.filter((s) => !hiddenL2.has(l2DirKey(l1Key, s.key))),
        ...custom.filter((s) => !hiddenL2.has(l2DirKey(l1Key, s.key))),
      ];
    };
    const getL2 = (l1: string, l2: string) =>
      l2o[l2DirKey(l1, l2)] ?? subs(l1).find((x) => x.key === l2)?.label ?? l2;
    const l3List = (l1: string, l2: string) => customL3[l3BucketKey(l1, l2)] ?? [];
    const getL3 = (l1: string, l2: string, l3: string) =>
      l3o[`${l1}:${l2}:${l3}`] ?? l3List(l1, l2).find((x) => x.key === l3)?.label ?? l3;

    const header = ["状态编码", "一级分类", "二级分类", "三级分类"];
    const lines: string[] = [];
    for (const l1 of allL1) {
      const l1Label = getL1(l1.key);
      lines.push(
        [codeMap[l1.key], l1Label, "", ""]
          .map((c) => `"${String(c).replace(/"/g, '""')}"`)
          .join(","),
      );
      for (const l2 of subs(l1.key)) {
        const l2Label = getL2(l1.key, l2.key);
        lines.push(
          [codeMap[l2DirKey(l1.key, l2.key)], l1Label, l2Label, ""]
            .map((c) => `"${String(c).replace(/"/g, '""')}"`)
            .join(","),
        );
        for (const l3 of l3List(l1.key, l2.key)) {
          const l3Label = getL3(l1.key, l2.key, l3.key);
          lines.push(
            [codeMap[`${l1.key}:${l2.key}:${l3.key}`], l1Label, l2Label, l3Label]
              .map((c) => `"${String(c).replace(/"/g, '""')}"`)
              .join(","),
          );
        }
      }
    }
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `status_categories_${Date.now()}.csv`;
    a.click();
  }

  function exportDetailCsv() {
    if (!filteredDetailRows.length) {
      message.warning("无数据可导出");
      return;
    }
    const header =
      selectedL1Key === TEMPERATURE_L1_KEY
        ? TEMPERATURE_DETAIL_COLUMNS.map((c) => c.title as string)
        : STATUS_DETAIL_COLUMNS.map((c) => c.title as string);
    const lines = filteredDetailRows.map((r) =>
      selectedL1Key === TEMPERATURE_L1_KEY
        ? [
            r.categoryCode,
            r.storageType,
            r.tempMin ?? "",
            r.tempMax ?? "",
            r.nameCn,
            r.maintType,
            r.remark,
            r.createdBy,
            r.createdById,
            r.createdAt,
            r.updatedBy,
            r.updatedById,
            r.updatedAt,
          ]
        : [
            r.categoryCode,
            r.nameCn,
            r.nameEn,
            r.maintType,
            r.remark,
            r.createdBy,
            r.createdById,
            r.createdAt,
            r.updatedBy,
            r.updatedById,
            r.updatedAt,
          ],
    ).map((cells) =>
      cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `status_detail_${selectedL1Label || "all"}_${Date.now()}.csv`;
    a.click();
  }

  return (
    <div className="sku-page">
      <div className="sku-query-toolbar">
        <div className="sku-query-toolbar-left">
          <span className="sku-query-toolbar-title">状态规格分类</span>
        </div>
        <Space wrap size={8}>
          <TemplateButton title="模板" onClick={downloadTemplate} />
          <Upload {...importProps}>
            <ImportButton title="导入" />
          </Upload>
          <ExportButton title="导出" onClick={exportCategoryCsv} />
        </Space>
      </div>

      <div className="sku-work-area">
        <ResizableSplit
          className="resizable-split-fill"
          defaultLeftPct={32}
          minLeftPx={260}
          minRightPx={400}
          left={
            <div className="panel-fill-pane">
              <StatusCategoryPanel
                ref={statusPanelRef}
                skus={skus}
                onCatalogChange={bumpCatalog}
                onSelectL1={setSelectedL1Key}
              />
            </div>
          }
          right={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title={selectedL1Key ? `${selectedL1Label}明细` : "状态明细"}
              size="small"
              extra={
                <Space size={8}>
                  <Button
                    type="text"
                    size="small"
                    icon={<EditOutlined />}
                    title="编辑选中行"
                    disabled={!detailSelectedKey}
                    onClick={openEditSelectedDetailRow}
                  />
                  <ExportButton title="导出明细" onClick={exportDetailCsv} />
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
              {!selectedL1Key ? (
                <div className="sku-empty-hint">请在左侧选择分类，查看对应明细。</div>
              ) : (
                <FlexTableHost>
                  {(scrollY) => (
                    <Table<StatusDetailRow>
                      rowKey="rowKey"
                      size="small"
                      dataSource={filteredDetailRows}
                      pagination={{ pageSize: 50, size: "small", showSizeChanger: true }}
                      scroll={{ x: "max-content", y: scrollY }}
                      columns={detailColumns}
                      rowSelection={{
                        type: "radio",
                        selectedRowKeys: detailSelectedKey ? [detailSelectedKey] : [],
                        onChange: (keys) => setDetailSelectedKey((keys[0] as string) ?? null),
                      }}
                      onRow={(row) => ({
                        onClick: () => setDetailSelectedKey(row.rowKey),
                      })}
                    />
                  )}
                </FlexTableHost>
              )}
            </Card>
          }
        />
      </div>
    </div>
  );
}
