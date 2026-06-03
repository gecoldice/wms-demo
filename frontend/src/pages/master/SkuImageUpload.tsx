import { useState } from "react";
import { Button, Image, Upload, message } from "antd";
import { DeleteOutlined, LoadingOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import type { UploadProps } from "antd";
import { masterApi } from "./api";
import { compressImage } from "./compress-image";

interface SkuImageUploadProps {
  value?: string;
  onChange?: (url?: string) => void;
}

export default function SkuImageUpload({ value, onChange }: SkuImageUploadProps) {
  const [uploading, setUploading] = useState(false);

  const uploadProps: UploadProps = {
    accept: "image/jpeg,image/png,image/webp,image/gif",
    showUploadList: false,
    disabled: uploading,
    beforeUpload: async (file) => {
      setUploading(true);
      try {
        const compressed = await compressImage(file);
        const res = await masterApi.uploadSkuImage(compressed);
        onChange?.(res.data.fileUrl);
        message.success(`图片已上传（${(compressed.size / 1024).toFixed(0)}KB）`);
      } catch (e) {
        message.error(String(e));
      } finally {
        setUploading(false);
      }
      return false;
    },
  };

  return (
    <div className="sku-image-upload">
      {value ? (
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <Image
            src={value}
            alt="商品图片"
            width={96}
            height={96}
            style={{ objectFit: "cover", borderRadius: 6, border: "1px solid #f0f0f0" }}
          />
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Upload {...uploadProps}>
              <Button size="small" loading={uploading} icon={<UploadOutlined />} title="重新上传" aria-label="重新上传" />
            </Upload>
            <Button size="small" danger icon={<DeleteOutlined />} title="删除" aria-label="删除" onClick={() => onChange?.(undefined)} />
          </div>
        </div>
      ) : (
        <Upload {...uploadProps}>
          <Button icon={uploading ? <LoadingOutlined /> : <PlusOutlined />} loading={uploading} title="上传商品图片" aria-label="上传商品图片" />
        </Upload>
      )}
      <div style={{ marginTop: 4, color: "#999", fontSize: 12 }}>
        支持 JPG/PNG/WebP，自动压缩至 200KB 以内
      </div>
    </div>
  );
}
