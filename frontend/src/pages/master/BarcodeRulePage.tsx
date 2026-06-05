import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Upload,
  message,
} from "antd";
import { EditOutlined, MinusOutlined, PlusOutlined } from "@ant-design/icons";
import type { UploadProps } from "antd";
import FlexTableHost from "../../components/FlexTableHost";
import ResizableSplit from "../../components/ResizableSplit";
import {
  ExportButton,
  ImportButton,
  TemplateButton,
} from "../../components/ActionIconButtons";
import { useTableRowSelection } from "../../hooks/useTableRowSelection";
import { useUiTheme } from "../../UiThemeProvider";
import { opts, useSkuMasterOptions } from "./sku-master-config";
import {
  BARCODE_RULE_CATEGORIES,
  BARCODE_RULE_TABLE_COLUMNS,
  categoryLabel,
  formatRuleTime,
  loadBarcodeRules,
  nextBarcodeRuleCode,
  persistBarcodeRules,
  touchBarcodeRule,
  type BarcodeRuleDefinition,
} from "./barcode-rule-constants";

function ruleToForm(r: BarcodeRuleDefinition) {
  return {
    ...r,
    createdAt: formatRuleTime(r.createdAt),
    updatedAt: formatRuleTime(r.updatedAt),
  };
}

export default function BarcodeRulePage() {
  const masterOptions = useSkuMasterOptions();
  const { colors } = useUiTheme();
  const [rules, setRules] = useState<BarcodeRuleDefinition[]>(loadBarcodeRules);
  const [selectedCategory, setSelectedCategory] = useState<string>("PRODUCT");
  const [detailOpen, setDetailOpen] = useState(false);
  const [editing, setEditing] = useState<BarcodeRuleDefinition | null>(null);
  const [form] = Form.useForm();

  const reload = useCallback(() => {
    setRules(loadBarcodeRules());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const filteredRules = useMemo(
    () => rules.filter((r) => r.category === selectedCategory),
    [rules, selectedCategory],
  );

  const tableData = useMemo(
    () =>
      filteredRules.map((r) => ({
        ...r,
        key: r.id,
        createdAt: formatRuleTime(r.createdAt),
        updatedAt: formatRuleTime(r.updatedAt),
      })),
    [filteredRules],
  );

  const { selectedRowKeys, rowSelection, clearSelection, handleRowClick } = useTableRowSelection(
    tableData,
    (r) => r.id,
  );
  const selectedId = selectedRowKeys.length === 1 ? (selectedRowKeys[0] as string) : null;

  function handleCategoryClick(key: string) {
    setSelectedCategory(key);
    clearSelection();
  }

  function openAdd() {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      category: selectedCategory,
      ruleCode: nextBarcodeRuleCode(rules),
      barcodeType: masterOptions.barcodeTypes?.[0],
      generationMode: masterOptions.barcodeGenerationModes?.[0],
      symbology: masterOptions.symbologies?.[0],
    });
    setDetailOpen(true);
  }

  function openEdit(row: BarcodeRuleDefinition) {
    setEditing(row);
    form.setFieldsValue(ruleToForm(row));
    setDetailOpen(true);
  }

  function openEditSelected() {
    const row = filteredRules.find((r) => r.id === selectedId);
    if (!row) {
      message.warning("请先选择一行");
      return;
    }
    openEdit(row);
  }

  function handleSave() {
    form.validateFields().then((v) => {
      const all = loadBarcodeRules();
      if (editing) {
        const idx = all.findIndex((r) => r.id === editing.id);
        if (idx >= 0) {
          all[idx] = touchBarcodeRule(all[idx], {
            ruleName: v.ruleName?.trim(),
            barcodeType: v.barcodeType,
            encodingRule: v.encodingRule?.trim(),
            symbology: v.symbology,
            length: v.length,
            prefix: v.prefix?.trim(),
            suffix: v.suffix?.trim(),
            serialDigits: v.serialDigits,
            generationMode: v.generationMode,
            printTemplate: v.printTemplate?.trim(),
            remark: v.remark?.trim(),
          });
        }
        message.success("已保存");
      } else {
        all.push(
          touchBarcodeRule(undefined, {
            category: selectedCategory,
            ruleCode: v.ruleCode,
            ruleName: v.ruleName?.trim(),
            barcodeType: v.barcodeType,
            encodingRule: v.encodingRule?.trim(),
            symbology: v.symbology,
            length: v.length,
            prefix: v.prefix?.trim(),
            suffix: v.suffix?.trim(),
            serialDigits: v.serialDigits,
            generationMode: v.generationMode,
            printTemplate: v.printTemplate?.trim(),
            remark: v.remark?.trim(),
          }, true),
        );
        message.success("创建成功");
      }
      persistBarcodeRules(all);
      reload();
      setDetailOpen(false);
    });
  }

  function handleDelete() {
    const targets = selectedRowKeys as string[];
    if (!targets.length) {
      message.warning("请先选择要删除的规则");
      return;
    }
    const all = loadBarcodeRules().filter((r) => !targets.includes(r.id));
    persistBarcodeRules(all);
    reload();
    clearSelection();
    message.success(targets.length > 1 ? `已删除 ${targets.length} 条` : "已删除");
  }

  function downloadTemplate() {
    const header = [
      "条码大类",
      "规则编码",
      "规则名称",
      "条码类型",
      "编码规则",
      "码制",
      "前缀",
      "后缀",
      "流水号位数",
      "生成方式",
      "备注",
    ];
    const sample = [
      categoryLabel("PRODUCT"),
      "TM00001",
      "默认商品条码",
      "商品条码(EAN-13)",
      "固定前缀+流水号",
      "EAN-13",
      "69",
      "",
      "5",
      "系统自动生成",
      "",
    ];
    const blob = new Blob(
      ["\uFEFF" + [header.join(","), sample.map((c) => `"${c}"`).join(",")].join("\n")],
      { type: "text/csv;charset=utf-8" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "barcode_rule_template.csv";
    a.click();
  }

  async function importFromFile(file: File) {
    const text = (await file.text()).replace(/^\uFEFF/, "");
    const rows = text.split(/\r?\n/).filter(Boolean);
    if (rows.length < 2) {
      message.error("文件无有效数据");
      return;
    }
    const all = loadBarcodeRules();
    let added = 0;
    for (const line of rows.slice(1)) {
      const cols =
        line.match(/("([^"]|"")*"|[^,]+)/g)?.map((c) =>
          c.replace(/^"|"$/g, "").replace(/""/g, '"').trim(),
        ) ?? [];
      const [catLabel, , ruleName, barcodeType, encodingRule, symbology, prefix, suffix, serialDigits, generationMode, remark] = cols;
      if (!ruleName?.trim()) continue;
      const category =
        BARCODE_RULE_CATEGORIES.find((c) => c.label === catLabel?.trim())?.key ?? selectedCategory;
      all.push(
        touchBarcodeRule(undefined, {
          category,
          ruleCode: nextBarcodeRuleCode(all),
          ruleName: ruleName.trim(),
          barcodeType,
          encodingRule,
          symbology,
          prefix,
          suffix,
          serialDigits: serialDigits ? Number(serialDigits) : undefined,
          generationMode,
          remark,
        }, true),
      );
      added++;
    }
    persistBarcodeRules(all);
    reload();
    message.success(`导入完成，新增 ${added} 条`);
  }

  function exportCsv() {
    if (!filteredRules.length) {
      message.warning("无数据可导出");
      return;
    }
    const header = BARCODE_RULE_TABLE_COLUMNS.map((c) => c.title as string);
    const lines = filteredRules.map((r) =>
      [
        r.ruleCode,
        r.ruleName,
        r.barcodeType,
        r.encodingRule,
        r.symbology,
        r.prefix,
        r.suffix,
        r.remark,
        r.createdBy,
        formatRuleTime(r.createdAt),
        r.updatedBy,
        formatRuleTime(r.updatedAt),
      ].map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `barcode_rules_${selectedCategory}_${Date.now()}.csv`;
    a.click();
  }

  const importProps: UploadProps = {
    accept: ".csv,.txt",
    showUploadList: false,
    beforeUpload: async (file) => {
      await importFromFile(file);
      return false;
    },
  };

  function renderToolbar() {
    return (
      <Space size={2} onClick={(e) => e.stopPropagation()}>
        <Button type="text" size="small" icon={<PlusOutlined />} title="新建" onClick={openAdd} />
        <Button
          type="text"
          size="small"
          icon={<EditOutlined />}
          title="编辑"
          disabled={selectedRowKeys.length !== 1}
          onClick={openEditSelected}
        />
        <Popconfirm
          title={selectedRowKeys.length > 1 ? `确认删除选中的 ${selectedRowKeys.length} 条？` : "确认删除？"}
          disabled={!selectedRowKeys.length}
          onConfirm={() => handleDelete()}
        >
          <Button
            type="text"
            size="small"
            icon={<MinusOutlined />}
            title="删除"
            danger
            disabled={!selectedRowKeys.length}
          />
        </Popconfirm>
      </Space>
    );
  }

  return (
    <div className="sku-page">
      <div className="sku-query-toolbar">
        <div className="sku-query-toolbar-left">
          <span className="sku-query-toolbar-title">条码规则</span>
        </div>
        <Space wrap size={8}>
          <TemplateButton title="模板" onClick={downloadTemplate} />
          <Upload {...importProps}>
            <ImportButton title="导入" />
          </Upload>
          <ExportButton title="导出" onClick={exportCsv} />
        </Space>
      </div>

      <div className="sku-work-area">
        <ResizableSplit
          className="resizable-split-fill"
          defaultLeftPct={28}
          minLeftPx={220}
          minRightPx={400}
          left={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title="条码分类"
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
                <div className="unit-category-list">
                  <div className="unit-tree">
                    {BARCODE_RULE_CATEGORIES.map((cat) => {
                      const count = rules.filter((r) => r.category === cat.key).length;
                      const selected = selectedCategory === cat.key;
                      return (
                        <div key={cat.key} className="unit-tree-group">
                          <div
                            className={`unit-tree-category${selected ? " active" : ""}`}
                            onClick={() => handleCategoryClick(cat.key)}
                          >
                            <Radio checked={selected} className="unit-tree-category-radio" />
                            <span className="unit-tree-category-label">
                              {cat.label}（{count}）
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Card>
          }
          right={
            <Card
              className="panel-fill-card category-dual-pane-card"
              title={`${categoryLabel(selectedCategory)}规则明细`}
              size="small"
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
              <FlexTableHost>
                {(scrollY) => (
                  <Table
                    rowKey="id"
                    size="small"
                    dataSource={tableData}
                    columns={BARCODE_RULE_TABLE_COLUMNS}
                    pagination={{ pageSize: 50, size: "small", showSizeChanger: true }}
                    scroll={{ x: "max-content", y: scrollY }}
                    rowSelection={rowSelection}
                    onRow={(row) => ({
                      onClick: (e) => handleRowClick(row, e),
                      onDoubleClick: () => openEdit(row as BarcodeRuleDefinition),
                      style: {
                        cursor: "pointer",
                        background: selectedRowKeys.includes(row.id) ? colors.selectedRow : undefined,
                      },
                    })}
                  />
                )}
              </FlexTableHost>
            </Card>
          }
        />
      </div>

      <Modal
        title={editing ? "编辑条码规则" : "新建条码规则"}
        open={detailOpen}
        onOk={handleSave}
        onCancel={() => setDetailOpen(false)}
        destroyOnClose
        width={720}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical" style={{ marginTop: 8 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="ruleCode" label="规则编码">
                <Input readOnly placeholder="自动生成" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="ruleName" label="规则名称" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="barcodeType" label="条码类型">
                <Select allowClear options={opts(masterOptions.barcodeTypes)} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="symbology" label="码制">
                <Select allowClear options={opts(masterOptions.symbologies)} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="encodingRule" label="编码规则">
                <Input placeholder="固定前缀+日期+流水号" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="length" label="条码长度">
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="prefix" label="前缀">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="suffix" label="后缀">
                <Input />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="serialDigits" label="流水号位数">
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="generationMode" label="生成方式">
                <Select allowClear options={opts(masterOptions.barcodeGenerationModes)} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="printTemplate" label="打印模板">
                <Input />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="remark" label="备注">
                <Input />
              </Form.Item>
            </Col>
            {editing && (
              <>
                <Col span={12}>
                  <Form.Item name="createdBy" label="创建人">
                    <Input readOnly />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="createdAt" label="创建时间">
                    <Input readOnly />
                  </Form.Item>
                </Col>
              </>
            )}
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
