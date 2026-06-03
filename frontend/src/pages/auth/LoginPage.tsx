import { Card, Form, Input } from "antd";
import { LoginButton } from "../../components/ActionIconButtons";

export default function LoginPage() {
  return (
    <Card title="登录" style={{ maxWidth: 400 }}>
      <Form layout="vertical" onFinish={(v) => fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(v) })}>
        <Form.Item name="username" label="用户名" rules={[{ required: true }]}><Input /></Form.Item>
        <Form.Item name="password" label="密码" rules={[{ required: true }]}><Input.Password /></Form.Item>
        <LoginButton title="登录" />
      </Form>
    </Card>
  );
}
