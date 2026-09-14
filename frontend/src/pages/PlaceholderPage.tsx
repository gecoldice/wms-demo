import { Card, Typography } from "antd";

export default function PlaceholderPage({ title }: { title: string; path?: string }) {
  return (
    <Card className="panel-fill-card" title={title}>
      <div className="sku-empty-hint">
        <Typography.Text type="secondary">页面暂未开放</Typography.Text>
      </div>
    </Card>
  );
}
