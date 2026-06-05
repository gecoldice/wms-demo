import { Card, Col, Row, Space, Typography, message } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import { useUiTheme } from "../../UiThemeProvider";
import { UI_THEME_PRESETS } from "../../theme";

export default function SystemSettingsPage() {
  const { themeId, setThemeId } = useUiTheme();

  function selectTheme(id: string) {
    if (id === themeId) return;
    setThemeId(id);
    message.success("UI 配色已切换，部分区域将即时生效");
  }

  return (
    <div className="app-page">
      <Card className="panel-fill-card" title="系统设置">
        <Typography.Title level={5} style={{ marginTop: 0 }}>
          UI 颜色设置
        </Typography.Title>
        <Typography.Paragraph type="secondary">
          选择全局界面配色方案。侧栏、按钮、表格与导航树会随主题切换；已选项即时保存。
        </Typography.Paragraph>
        <Row gutter={[16, 16]}>
          {UI_THEME_PRESETS.map((preset) => {
            const active = preset.id === themeId;
            return (
              <Col key={preset.id} xs={24} sm={12} lg={8}>
                <Card
                  size="small"
                  hoverable
                  className={`ui-theme-card${active ? " ui-theme-card-active" : ""}`}
                  onClick={() => selectTheme(preset.id)}
                  styles={{ body: { padding: 16 } }}
                >
                  <Space direction="vertical" size={8} style={{ width: "100%" }}>
                    <Space align="center" style={{ width: "100%", justifyContent: "space-between" }}>
                      <Typography.Text strong>{preset.name}</Typography.Text>
                      {active ? <CheckOutlined style={{ color: "var(--wms-primary)" }} /> : null}
                    </Space>
                    <div className="ui-theme-swatches">
                      {preset.swatches.map((color) => (
                        <span key={color} className="ui-theme-swatch" style={{ background: color }} />
                      ))}
                    </div>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {preset.description}
                    </Typography.Text>
                  </Space>
                </Card>
              </Col>
            );
          })}
        </Row>
      </Card>
    </div>
  );
}
