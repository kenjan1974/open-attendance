import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Alert,
  Button,
  Form,
  Input,
  Result,
  Spin,
  Typography,
  App,
} from "antd";
import { LockOutlined } from "@ant-design/icons";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ApiResponse } from "../api/types";

const { Title, Text } = Typography;

interface VerifyResponse {
  valid: boolean;
}

interface ResetPasswordFormValues {
  newPassword: string;
  confirmPassword: string;
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:3000/api/v1";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { message } = App.useApp();
  const token = useMemo(() => searchParams.get("token") ?? "", [searchParams]);
  const [isVerifying, setIsVerifying] = useState(true);
  const [isValid, setIsValid] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [form] = Form.useForm<ResetPasswordFormValues>();

  useEffect(() => {
    let ignore = false;

    async function verifyToken() {
      if (!token) {
        setIsValid(false);
        setIsVerifying(false);
        return;
      }

      try {
        const { data } = await axios.get<ApiResponse<VerifyResponse>>(
          `${apiBaseUrl}/auth/reset-password/verify`,
          { params: { token } },
        );
        if (!ignore) {
          setIsValid(data.data.valid);
        }
      } catch {
        if (!ignore) {
          setIsValid(false);
        }
      } finally {
        if (!ignore) {
          setIsVerifying(false);
        }
      }
    }

    void verifyToken();
    return () => {
      ignore = true;
    };
  }, [token]);

  const onFinish = async (values: ResetPasswordFormValues) => {
    setIsSubmitting(true);
    try {
      await axios.post<ApiResponse<{ message: string }>>(
        `${apiBaseUrl}/auth/reset-password`,
        {
          token,
          newPassword: values.newPassword,
        },
      );
      setIsDone(true);
      message.success("密碼已重設");
    } catch (err: unknown) {
      const errorMsg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || "密碼重設失敗，請重新申請連結";
      message.error(errorMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const goLogin = () => navigate("/login", { replace: true });

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#f5f5f5",
        padding: 24,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 420,
          padding: 40,
          background: "#fff",
          borderRadius: 8,
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.08)",
        }}
      >
        {isVerifying ? (
          <div style={{ textAlign: "center", padding: "48px 0" }}>
            <Spin />
          </div>
        ) : isDone ? (
          <Result
            status="success"
            title="密碼已重設完成"
            subTitle="請使用「員工編號 + 新密碼」回 App 重新登入。"
            extra={
              <Button type="primary" onClick={goLogin}>
                回登入
              </Button>
            }
          />
        ) : !isValid ? (
          <Result
            status="warning"
            title="連結已失效或已被使用"
            subTitle="請聯絡管理者重新寄送密碼重設連結。"
            extra={
              <Button type="primary" onClick={goLogin}>
                回登入
              </Button>
            }
          />
        ) : (
          <>
            <div style={{ textAlign: "center", marginBottom: 28 }}>
              <Title level={3} style={{ marginBottom: 4 }}>
                重設密碼
              </Title>
              <Text type="secondary">請設定新的登入密碼</Text>
            </div>

            <Alert
              type="info"
              showIcon
              message="重設完成後，請使用員工編號與新密碼回 App 登入。"
              style={{ marginBottom: 24 }}
            />

            <Form<ResetPasswordFormValues>
              form={form}
              name="reset-password"
              onFinish={onFinish}
              autoComplete="off"
              size="large"
              layout="vertical"
            >
              <Form.Item
                label="新密碼"
                name="newPassword"
                rules={[
                  { required: true, message: "請輸入新密碼" },
                  { min: 8, message: "新密碼需至少 8 個字元" },
                  {
                    pattern: /^(?=.*[a-zA-Z])(?=.*\d).+$/,
                    message: "新密碼需包含英文與數字",
                  },
                ]}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder="至少 8 碼，含英文與數字"
                />
              </Form.Item>

              <Form.Item
                label="確認新密碼"
                name="confirmPassword"
                dependencies={["newPassword"]}
                rules={[
                  { required: true, message: "請再次輸入新密碼" },
                  ({ getFieldValue }) => ({
                    validator(_, value: string | undefined) {
                      if (!value || getFieldValue("newPassword") === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error("兩次輸入的密碼不一致"));
                    },
                  }),
                ]}
              >
                <Input.Password
                  prefix={<LockOutlined />}
                  placeholder="再次輸入新密碼"
                />
              </Form.Item>

              <Form.Item style={{ marginBottom: 0 }}>
                <Button
                  type="primary"
                  htmlType="submit"
                  block
                  loading={isSubmitting}
                >
                  設定新密碼
                </Button>
              </Form.Item>
            </Form>
          </>
        )}
      </div>
    </div>
  );
}
