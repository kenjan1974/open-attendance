import { Button, Divider, Form, Input, Typography, App } from "antd";
import { LockOutlined, IdcardOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useLogin } from "../api/hooks/useAuth";
import { tokenStorage } from "../lib/auth";

const { Title, Text } = Typography;

interface LoginFormValues {
  empNo: string;
  password: string;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { message } = App.useApp();
  const loginMutation = useLogin();

  const onFinish = async (values: LoginFormValues) => {
    try {
      const result = await loginMutation.mutateAsync(values);
      tokenStorage.setTokens(result.accessToken, result.refreshToken);
      message.success(`歡迎回來，${result.employee.name}`);
      navigate("/", { replace: true });
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || "登入失敗，請檢查帳號密碼";
      message.error(errorMsg);
    }
  };

  const handleLineLogin = () => {
    const apiBase = import.meta.env.VITE_API_BASE_URL;
    if (!apiBase) {
      message.error("VITE_API_BASE_URL 未設定，無法導向 LINE 登入");
      return;
    }
    window.location.href = `${apiBase}/auth/line`;
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f5f5f5",
      }}
    >
      <div
        style={{
          width: 400,
          padding: 40,
          background: "#fff",
          borderRadius: 8,
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <Title level={3} style={{ marginBottom: 4 }}>
            差勤管理系統
          </Title>
          <Text type="secondary">員工入口 / 管理後台</Text>
        </div>

        <Form<LoginFormValues>
          name="login"
          onFinish={onFinish}
          autoComplete="off"
          size="large"
          layout="vertical"
        >
          <Form.Item
            name="empNo"
            rules={[{ required: true, message: "請輸入員工編號" }]}
          >
            <Input prefix={<IdcardOutlined />} placeholder="員工編號" />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[{ required: true, message: "請輸入密碼" }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="密碼" />
          </Form.Item>

          <Form.Item style={{ marginBottom: 16 }}>
            <Button
              type="primary"
              htmlType="submit"
              block
              loading={loginMutation.isPending}
            >
              登入
            </Button>
          </Form.Item>
        </Form>

        <Divider plain>
          <Text type="secondary" style={{ fontSize: 13 }}>
            或
          </Text>
        </Divider>

        <Button
          block
          size="large"
          onClick={handleLineLogin}
          style={{
            borderColor: "#06C755",
            color: "#06C755",
          }}
        >
          以 LINE 登入
        </Button>
      </div>
    </div>
  );
}
