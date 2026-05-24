import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { App, Spin, Typography } from "antd";
import apiClient from "../api/client";
import { tokenStorage } from "../lib/auth";

const { Title, Text } = Typography;

interface LineExchangeResponse {
  success: boolean;
  data: {
    accessToken: string;
    refreshToken: string;
    employee: { name: string };
  };
}

export default function LineCallbackPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { message } = App.useApp();
  const exchanged = useRef(false);

  useEffect(() => {
    if (exchanged.current) return;
    exchanged.current = true;

    const loginCode = params.get("loginCode");
    if (!loginCode) {
      message.error("缺少 loginCode，請重新登入");
      navigate("/login", { replace: true });
      return;
    }

    apiClient
      .post<LineExchangeResponse>("/auth/line/exchange", { loginCode })
      .then(({ data }) => {
        const { accessToken, refreshToken, employee } = data.data;
        tokenStorage.setTokens(accessToken, refreshToken);
        message.success(`歡迎回來，${employee.name}`);
        navigate("/", { replace: true });
      })
      .catch((err: unknown) => {
        const errorMsg =
          (err as { response?: { data?: { error?: string } } })?.response?.data
            ?.error || "LINE 登入碼無效或已過期，請重新登入";
        message.error(errorMsg);
        navigate("/login", { replace: true });
      });
  }, [params, navigate, message]);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 16,
        background: "#f5f5f5",
      }}
    >
      <Spin size="large" />
      <Title level={4} style={{ margin: 0 }}>
        LINE 登入處理中
      </Title>
      <Text type="secondary">正在驗證您的 LINE 帳號…</Text>
    </div>
  );
}
