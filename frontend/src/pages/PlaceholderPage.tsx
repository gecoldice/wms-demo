import { Card, Typography } from "antd";

export default function PlaceholderPage({ title, path }: { title: string; path?: string }) {
  return (
    <Card className="panel-fill-card" title={title}>
      <div className="sku-empty-hint">
        <div>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            路由占位：{path || title}
          </Typography.Paragraph>
          <Typography.Text type="secondary">待对应 Agent 实现</Typography.Text>
        </div>
      </div>
    </Card>
  );
}
