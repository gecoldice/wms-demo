import { Card, Form, Input, message } from "antd";
import { useNavigate } from "react-router-dom";
import { LoginButton } from "../../components/ActionIconButtons";
import { useAuth } from "../../auth/AuthContext";
import { formatLoginError } from "../../auth/login-error";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", minHeight: "100vh", background: "#E8E2F0" }}>
      <Card title="WMS 登录" style={{ maxWidth: 400, width: "100%" }}>
        <Form
          layout="vertical"
          onFinish={async (v) => {
            try {
              await login(v.username, v.password);
              message.success("登录成功");
              navigate("/master/skus", { replace: true });
            } catch (e) {
              message.error(formatLoginError(e));
            }
          }}
        >
          <Form.Item name="username" label="用户名" rules={[{ required: true }]} initialValue="admin">
            <Input />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true }]} initialValue="admin123">
            <Input.Password />
          </Form.Item>
          <LoginButton title="登录" />
        </Form>
        <div style={{ marginTop: 12, color: "#888", fontSize: 12 }}>
          默认账号：admin / admin123 · 主管：supervisor / super123
        </div>
      </Card>
    </div>
  );
}
