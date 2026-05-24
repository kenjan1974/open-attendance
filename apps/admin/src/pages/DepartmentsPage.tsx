import { useState } from "react";
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Row,
  Tag,
  message,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  useDepartments,
  useCreateDepartment,
  useUpdateDepartment,
  useDeleteDepartment,
} from "../api/hooks/useDepartments";
import { useEmployees } from "../api/hooks/useEmployees";
import type { Department } from "../api/types";

export default function DepartmentsPage() {
  const { data: departments = [], isLoading } = useDepartments();
  const { data: empData } = useEmployees({ limit: 100, status: "active" });
  const create = useCreateDepartment();
  const update = useUpdateDepartment();
  const remove = useDeleteDepartment();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form] = Form.useForm();

  const empOptions = (empData?.data ?? []).map((e) => ({
    value: e.id,
    label: e.name,
  }));

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setModalOpen(true);
  };
  const openEdit = (dept: Department) => {
    setEditing(dept);
    form.setFieldsValue({
      name: dept.name,
      managerId: dept.managerId,
      isActive: dept.isActive,
    });
    setModalOpen(true);
  };

  const onOk = async () => {
    const values = await form.validateFields();
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...values });
        message.success("部門已更新");
      } else {
        await create.mutateAsync(values);
        message.success("部門已建立");
      }
      setModalOpen(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      message.error(msg || "操作失敗");
    }
  };

  const onDelete = (dept: Department) => {
    Modal.confirm({
      title: `確定刪除「${dept.name}」？`,
      okText: "刪除",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await remove.mutateAsync(dept.id);
          message.success("部門已刪除");
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "刪除失敗");
        }
      },
    });
  };

  const columns: ColumnsType<Department> = [
    { title: "部門名稱", dataIndex: "name" },
    { title: "主管", dataIndex: ["manager", "name"], render: (v) => v ?? "—" },
    {
      title: "狀態",
      dataIndex: "isActive",
      width: 80,
      render: (v: boolean) => (
        <Tag color={v ? "success" : "default"}>{v ? "啟用" : "停用"}</Tag>
      ),
    },
    {
      title: "操作",
      width: 120,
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
          <Button
            type="link"
            danger
            icon={<DeleteOutlined />}
            size="small"
            onClick={() => onDelete(record)}
          >
            刪除
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        部門管理
      </div>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Row justify="end" style={{ marginBottom: 16 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增部門
          </Button>
        </Row>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={departments}
          loading={isLoading}
          pagination={false}
          size="middle"
        />
      </div>

      <Modal
        title={editing ? "編輯部門" : "新增部門"}
        open={modalOpen}
        onOk={onOk}
        onCancel={() => setModalOpen(false)}
        okText="儲存"
        cancelText="取消"
        confirmLoading={create.isPending || update.isPending}
        width={420}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            label="部門名稱"
            name="name"
            rules={[{ required: true, message: "請輸入部門名稱" }]}
          >
            <Input />
          </Form.Item>
          <Form.Item label="部門主管" name="managerId">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              options={empOptions}
              placeholder="選擇主管（可選）"
            />
          </Form.Item>
          <Form.Item
            label="啟用狀態"
            name="isActive"
            valuePropName="checked"
            initialValue={true}
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
