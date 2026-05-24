import { useState } from "react";
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  Switch,
  Select,
  Row,
  Col,
  Tag,
  message,
} from "antd";
import { PlusOutlined, EditOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  useLeaveTypes,
  useCreateLeaveType,
  useUpdateLeaveType,
  useToggleLeaveType,
} from "../api/hooks/useLeaveTypes";
import type { LeaveType } from "../api/types";

const MIN_UNIT_LABEL: Record<string, string> = {
  hour: "小時",
  half_day: "半天",
  day: "天",
};
const PAY_TYPE_LABEL: Record<string, string> = {
  full: "全薪",
  half: "半薪",
  unpaid: "無薪",
};
const PAY_TYPE_COLOR: Record<string, string> = {
  full: "green",
  half: "orange",
  unpaid: "default",
};

export default function LeaveTypesPage() {
  const { data: leaveTypes = [], isLoading } = useLeaveTypes();
  const create = useCreateLeaveType();
  const update = useUpdateLeaveType();
  const toggle = useToggleLeaveType();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveType | null>(null);
  const [form] = Form.useForm();

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };
  const openEdit = (lt: LeaveType) => {
    setEditing(lt);
    form.setFieldsValue(lt);
    setModalOpen(true);
  };

  const onOk = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...values });
        message.success("假別已更新");
      } else {
        await create.mutateAsync(values);
        message.success("假別已建立");
      }
      setModalOpen(false);
    } catch {
      message.error("操作失敗");
    }
  };

  const onToggle = async (lt: LeaveType) => {
    try {
      await toggle.mutateAsync(lt.id);
      message.success(`已${lt.isActive ? "停用" : "啟用"}「${lt.name}」`);
    } catch {
      message.error("操作失敗");
    }
  };

  const columns: ColumnsType<LeaveType> = [
    { title: "代碼", dataIndex: "code", width: 130, render: (v) => v ?? "—" },
    { title: "假別名稱", dataIndex: "name", width: 120 },
    {
      title: "最多天數",
      dataIndex: "maxDays",
      width: 90,
      render: (v) => v ?? "無限制",
    },
    {
      title: "最小單位",
      dataIndex: "minUnit",
      width: 80,
      render: (v: string) => MIN_UNIT_LABEL[v] ?? v,
    },
    {
      title: "薪資類型",
      dataIndex: "payType",
      width: 80,
      render: (v: string) => (
        <Tag color={PAY_TYPE_COLOR[v]}>{PAY_TYPE_LABEL[v] ?? v}</Tag>
      ),
    },
    {
      title: "需簽核",
      dataIndex: "needsApproval",
      width: 70,
      render: (v: boolean) => (v ? "是" : "否"),
    },
    {
      title: "後台核發",
      dataIndex: "isBackendGranted",
      width: 80,
      render: (v: boolean) => (v ? "是" : "否"),
    },
    {
      title: "連續假",
      dataIndex: "isContinuous",
      width: 70,
      render: (v: boolean) => (v ? "是" : "否"),
    },
    {
      title: "需附件",
      dataIndex: "requiresAttachment",
      width: 70,
      render: (v: boolean) => (v ? "是" : "否"),
    },
    { title: "排序", dataIndex: "sortOrder", width: 60 },
    {
      title: "狀態",
      dataIndex: "isActive",
      width: 70,
      render: (v: boolean) => (
        <Tag color={v ? "success" : "default"}>{v ? "啟用" : "停用"}</Tag>
      ),
    },
    {
      title: "操作",
      width: 140,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            size="small"
            onClick={() => openEdit(record)}
          >
            編輯
          </Button>
          <Button type="link" size="small" onClick={() => onToggle(record)}>
            {record.isActive ? "停用" : "啟用"}
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        假別設定
      </div>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Row justify="end" style={{ marginBottom: 16 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增假別
          </Button>
        </Row>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={leaveTypes}
          loading={isLoading}
          pagination={false}
          size="middle"
          scroll={{ x: 1100 }}
        />
      </div>

      <Modal
        title={editing ? "編輯假別" : "新增假別"}
        open={modalOpen}
        onOk={onOk}
        onCancel={() => setModalOpen(false)}
        okText="儲存"
        cancelText="取消"
        confirmLoading={create.isPending || update.isPending}
        width={560}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="假別名稱"
                name="name"
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="代碼" name="code">
                <Input placeholder="如 annual_leave" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="最多天數" name="maxDays">
                <InputNumber
                  min={0}
                  step={0.5}
                  style={{ width: "100%" }}
                  placeholder="無限制"
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="最小單位" name="minUnit" initialValue="day">
                <Select
                  options={[
                    { value: "hour", label: "小時" },
                    { value: "half_day", label: "半天" },
                    { value: "day", label: "天" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                label="最小單位值"
                name="minUnitValue"
                initialValue={1}
              >
                <InputNumber min={0.5} step={0.5} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item label="薪資類型" name="payType" initialValue="full">
                <Select
                  options={[
                    { value: "full", label: "全薪" },
                    { value: "half", label: "半薪" },
                    { value: "unpaid", label: "無薪" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="排序" name="sortOrder" initialValue={0}>
                <InputNumber min={0} style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="審核層級" name="approvalLevel" initialValue={1}>
                <Select
                  options={[
                    { value: 1, label: "第 1 層" },
                    { value: 2, label: "第 2 層" },
                    { value: 3, label: "第 3 層" },
                  ]}
                />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={6}>
              <Form.Item
                label="需簽核"
                name="needsApproval"
                valuePropName="checked"
                initialValue={true}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                label="後台核發"
                name="isBackendGranted"
                valuePropName="checked"
                initialValue={false}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                label="連續假"
                name="isContinuous"
                valuePropName="checked"
                initialValue={false}
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                label="需附件"
                name="requiresAttachment"
                valuePropName="checked"
                initialValue={false}
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
