import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Descriptions,
  Modal,
  Space,
  Tag,
  Upload,
  message,
} from "antd";
import { FilePdfOutlined, RobotOutlined, ScanOutlined } from "@ant-design/icons";
import type { UploadFile } from "antd/es/upload/interface";
import { CancelButton, ConfirmButton } from "../../components/ActionIconButtons";
import { msdsApi, type MsdsParseResult } from "./api";

interface MsdsPanelProps {
  onApply: (result: MsdsParseResult) => void;
  msdsFileUrl?: string;
  msdsFileName?: string;
}

export default function MsdsPanel({ onApply, msdsFileUrl, msdsFileName }: MsdsPanelProps) {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const [parsing, setParsing] = useState(false);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [preview, setPreview] = useState<MsdsParseResult | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    msdsApi.llmStatus().then((r) => setLlmConfigured(r.data.configured)).catch(() => {});
  }, []);

  async function handleParse(mode: "rule" | "llm") {
    const file = fileList[0]?.originFileObj;
    if (!file) {
      message.warning("请先上传 MSDS PDF 文件");
      return;
    }
    setParsing(true);
    try {
      const res = await msdsApi.parseMsds(file, mode);
      setPreview(res.data);
      setPreviewOpen(true);
      message.success(
        mode === "llm"
          ? "大模型识别完成，请核对后应用到表单"
          : `规则识别完成（置信度 ${Math.round(res.data.confidence * 100)}%）`,
      );
    } catch (e) {
      const err = String(e);
      if (err.includes("LLM_NOT_CONFIGURED") || err.includes("大模型服务尚未配置")) {
        message.info("大模型尚未部署，请在第二阶段配置 MSDS_LLM_ENDPOINT 后使用");
      } else {
        message.error(err);
      }
    } finally {
      setParsing(false);
    }
  }

  function applyPreview() {
    if (!preview) return;
    onApply(preview);
    setPreviewOpen(false);
    message.success("已填入表单，请核对后保存");
  }

  const previewFields: [string, string | undefined][] = preview
    ? [
        ["中文品名", preview.nameCn],
        ["英文品名", preview.nameEn],
        ["GHS 危险大类", preview.ghsHazardCategories],
        ["GHS 危险项别", preview.ghsHazardItems],
        ["信号词", preview.signalWord],
        ["H 码", preview.hStatements],
        ["P 码", preview.pStatements],
        ["UN 编号", preview.unNo],
        ["运输名称", preview.psn],
        ["危险货物类别", preview.dgClass],
        ["包装类别", preview.pg],
        ["闪点", preview.flashPoint],
        ["沸点", preview.boilingPoint],
        ["物理形态", preview.physicalForm],
        ["储存条件", preview.storageConditions],
        ["个人防护", preview.ppeRequirements],
        ["应急处置", preview.emergencyMeasures],
      ]
    : [];

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="上传 MSDS（PDF）后可自动识别 GHS 信息并预填表单；识别结果需人工核对确认。"
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <Upload
          accept=".pdf,application/pdf"
          maxCount={1}
          fileList={fileList}
          beforeUpload={(f) => {
            setFileList([{ uid: f.uid, name: f.name, originFileObj: f }]);
            return false;
          }}
          onRemove={() => setFileList([])}
        >
          <Button icon={<FilePdfOutlined />} title="选择 MSDS 附件" aria-label="选择 MSDS 附件" />
        </Upload>
        <Button
          type="primary"
          icon={<ScanOutlined />}
          title="规则识别 GHS"
          aria-label="规则识别 GHS"
          loading={parsing}
          onClick={() => handleParse("rule")}
        />
        <Button
          icon={<RobotOutlined />}
          loading={parsing}
          onClick={() => handleParse("llm")}
          title={llmConfigured ? "大模型分析" : "大模型分析（待接入）"}
          aria-label="大模型分析"
        />
        {!llmConfigured && <Tag color="default">待接入</Tag>}
      </Space>
      {(msdsFileName || msdsFileUrl) && (
        <div style={{ fontSize: 12, color: "#666" }}>
          已关联 MSDS：
          {msdsFileUrl ? (
            <a href={msdsFileUrl} target="_blank" rel="noreferrer">
              {msdsFileName ?? msdsFileUrl}
            </a>
          ) : (
            msdsFileName
          )}
        </div>
      )}

      <Modal
        title="MSDS 识别结果预览"
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        width={720}
        footer={[
          <CancelButton key="cancel" title="取消" onClick={() => setPreviewOpen(false)} />,
          <ConfirmButton key="apply" title="应用到表单" onClick={applyPreview} />,
        ]}
      >
        {preview && (
          <>
            <Space style={{ marginBottom: 12 }}>
              <Tag color="blue">来源：{preview.source === "rule" ? "规则引擎" : preview.source}</Tag>
              <Tag color={preview.confidence >= 0.7 ? "green" : "orange"}>
                置信度 {Math.round(preview.confidence * 100)}%
              </Tag>
              {preview.msdsParseStatus && <Tag>{preview.msdsParseStatus}</Tag>}
            </Space>
            <Descriptions bordered size="small" column={1}>
              {previewFields
                .filter(([, v]) => v)
                .map(([label, value]) => (
                  <Descriptions.Item key={label} label={label}>
                    {value}
                  </Descriptions.Item>
                ))}
            </Descriptions>
          </>
        )}
      </Modal>
    </>
  );
}
