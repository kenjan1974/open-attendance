import { useState } from "react";
import {
  Card,
  Descriptions,
  Tag,
  Button,
  Modal,
  Form,
  Input,
  message,
  Space,
  Typography,
  Divider,
} from "antd";
import {
  UserOutlined,
  LockOutlined,
  IdcardOutlined,
  CalendarOutlined,
  TableOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useMe, useChangePassword } from "../api/hooks/useAuth";
import { useAuthContext } from "../lib/authContext";

const { Title } = Typography;

const ROLE_LABEL: Record<number, string> = {
  1: "管理員",
  2: "一般員工",
  99: "老闆",
};

const ROLE_COLOR: Record<number, string> = {
  1: "blue",
  2: "default",
  99: "gold",
};

export default function ProfilePage() {
  const navigate = useNavigate();
  const { data: me, isLoading } = useMe();
  const { isClockExempt } = useAuthContext();
  const changePassword = useChangePassword();
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [form] = Form.useForm();

  const handleChangePassword = async (values: {
    currentPassword: string;
    newPassword: string;
  }) => {
    try {
      await changePassword.mutateAsync(values);
      message.success("密碼已變更");
      setPwModalOpen(false);
      form.resetFields();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ?? "變更密碼失敗";
      message.error(msg);
    }
  };

  if (isLoading || !me) return null;

  return (
    <div style={{ maxWidth: 720 }}>
      <Title level={4}>
        <UserOutlined /> 個人設定
      </Title>

      <Card style={{ marginBottom: 24 }}>
        <Descriptions column={1} bordered size="middle">
          <Descriptions.Item label="姓名">{me.name}</Descriptions.Item>
          <Descriptions.Item label="工號">{me.empNo}</Descriptions.Item>
          <Descriptions.Item label="角色">
            <Tag color={ROLE_COLOR[me.role] || "default"}>
              {ROLE_LABEL[me.role] || "未知"}
            </Tag>
            {isClockExempt && <Tag color="purple">免打卡身分</Tag>}
          </Descriptions.Item>
          <Descriptions.Item label="Email">{me.email || "—"}</Descriptions.Item>
          <Descriptions.Item label="電話">{me.phone || "—"}</Descriptions.Item>
          <Descriptions.Item label="部門">
            {me.departmentName || "—"}
          </Descriptions.Item>
          <Descriptions.Item label="班別">
            {me.shiftName || "—"}
          </Descriptions.Item>
          <Descriptions.Item label="到職日">
            {me.hireDate || "—"}
          </Descriptions.Item>
          <Descriptions.Item label="LINE 綁定">
            {me.lineUserId ? (
              <Tag color="green">{me.lineDisplayName || "已綁定"}</Tag>
            ) : (
              <Tag>未綁定</Tag>
            )}
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="快捷功能" style={{ marginBottom: 24 }}>
        <Space wrap>
          <Button
            icon={<CalendarOutlined />}
            onClick={() => navigate("/my/attendance")}
          >
            我的出勤
          </Button>
          <Button
            icon={<TableOutlined />}
            onClick={() => navigate("/my/attendance/report")}
          >
            月出勤報表
          </Button>
        </Space>
        <Divider style={{ margin: "16px 0" }} />
        <Typography.Text type="secondary">
          可從這裡快速查看個人出勤紀錄與月出勤報表。
        </Typography.Text>
      </Card>

      <Space>
        <Button
          type="primary"
          icon={<LockOutlined />}
          onClick={() => setPwModalOpen(true)}
        >
          變更密碼
        </Button>
        <Button icon={<IdcardOutlined />} disabled>
          關於系統
        </Button>
      </Space>

      <Modal
        title="變更密碼"
        open={pwModalOpen}
        onCancel={() => {
          setPwModalOpen(false);
          form.resetFields();
        }}
        footer={null}
      >
        <Form form={form} layout="vertical" onFinish={handleChangePassword}>
          <Form.Item
            name="currentPassword"
            label="目前密碼"
            rules={[{ required: true, message: "請輸入目前密碼" }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="newPassword"
            label="新密碼"
            rules={[
              { required: true, message: "請輸入新密碼" },
              { min: 8, message: "至少 8 個字元" },
              {
                pattern: /^(?=.*[a-zA-Z])(?=.*\d).+$/,
                message: "需包含英文與數字",
              },
            ]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="確認新密碼"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "請再次輸入新密碼" },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue("newPassword") === value) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error("兩次密碼輸入不一致"));
                },
              }),
            ]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item style={{ textAlign: "right", marginBottom: 0 }}>
            <Space>
              <Button
                onClick={() => {
                  setPwModalOpen(false);
                  form.resetFields();
                }}
              >
                取消
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                loading={changePassword.isPending}
              >
                確認變更
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
