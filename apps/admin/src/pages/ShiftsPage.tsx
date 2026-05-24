import { useState } from "react";
import {
  Table,
  Button,
  Space,
  Modal,
  Form,
  Input,
  InputNumber,
  TimePicker,
  Radio,
  Switch,
  Row,
  Tag,
  message,
} from "antd";
import { PlusOutlined, EditOutlined, DeleteOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useShifts,
  useCreateShift,
  useUpdateShift,
  useDeleteShift,
} from "../api/hooks/useShifts";
import type { Shift, CreateShiftPayload } from "../api/types";

export default function ShiftsPage() {
  const { data: shifts = [], isLoading } = useShifts();
  const create = useCreateShift();
  const update = useUpdateShift();
  const remove = useDeleteShift();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Shift | null>(null);
  const [shiftType, setShiftType] = useState<"fixed" | "flexible">("fixed");
  const [form] = Form.useForm();

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setShiftType("fixed");
    setModalOpen(true);
  };

  const openEdit = (shift: Shift) => {
    setEditing(shift);
    setShiftType(shift.shiftType);
    form.setFieldsValue({
      name: shift.name,
      shiftType: shift.shiftType,
      startTime: shift.startTime ? dayjs(shift.startTime, "HH:mm:ss") : null,
      endTime: shift.endTime ? dayjs(shift.endTime, "HH:mm:ss") : null,
      flexMinutes: shift.flexMinutes,
      minHours: shift.minHours,
      isDefault: shift.isDefault,
    });
    setModalOpen(true);
  };

  const onOk = async () => {
    const values = await form.validateFields();
    const payload: CreateShiftPayload = {
      name: values.name,
      shiftType: values.shiftType,
      isDefault: values.isDefault ?? false,
      startTime: values.startTime
        ? (values.startTime as dayjs.Dayjs).format("HH:mm")
        : undefined,
      endTime: values.endTime
        ? (values.endTime as dayjs.Dayjs).format("HH:mm")
        : undefined,
      flexMinutes: values.flexMinutes,
      minHours: values.minHours,
    };
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...payload });
        message.success("班別已更新");
      } else {
        await create.mutateAsync(payload);
        message.success("班別已建立");
      }
      setModalOpen(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      message.error(msg || "操作失敗");
    }
  };

  const onDelete = (shift: Shift) => {
    Modal.confirm({
      title: `確定刪除「${shift.name}」？`,
      okText: "刪除",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await remove.mutateAsync(shift.id);
          message.success("班別已刪除");
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "刪除失敗");
        }
      },
    });
  };

  const columns: ColumnsType<Shift> = [
    { title: "班別名稱", dataIndex: "name" },
    {
      title: "類型",
      dataIndex: "shiftType",
      width: 90,
      render: (v: string) => (
        <Tag color={v === "fixed" ? "blue" : "green"}>
          {v === "fixed" ? "固定班" : "彈性班"}
        </Tag>
      ),
    },
    {
      title: "時間/工時",
      width: 160,
      render: (_, r) =>
        r.shiftType === "fixed"
          ? `${r.startTime?.slice(0, 5) ?? ""} ~ ${r.endTime?.slice(0, 5) ?? ""}`
          : `最低 ${r.minHours} 小時`,
    },
    {
      title: "預設班",
      dataIndex: "isDefault",
      width: 80,
      render: (v: boolean) => (v ? <Tag color="gold">預設</Tag> : "—"),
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
        班別設定
      </div>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Row justify="end" style={{ marginBottom: 16 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新增班別
          </Button>
        </Row>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={shifts}
          loading={isLoading}
          pagination={false}
          size="middle"
        />
      </div>

      <Modal
        title={editing ? "編輯班別" : "新增班別"}
        open={modalOpen}
        onOk={onOk}
        onCancel={() => setModalOpen(false)}
        okText="儲存"
        cancelText="取消"
        confirmLoading={create.isPending || update.isPending}
        width={480}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="班別名稱" name="name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="類型" name="shiftType" initialValue="fixed">
            <Radio.Group
              onChange={(e) =>
                setShiftType(e.target.value as "fixed" | "flexible")
              }
            >
              <Radio value="fixed">固定班</Radio>
              <Radio value="flexible">彈性班</Radio>
            </Radio.Group>
          </Form.Item>
          {shiftType === "fixed" && (
            <>
              <Space size={16}>
                <Form.Item
                  label="上班時間"
                  name="startTime"
                  rules={[{ required: true, message: "請選擇上班時間" }]}
                >
                  <TimePicker format="HH:mm" minuteStep={5} />
                </Form.Item>
                <Form.Item
                  label="下班時間"
                  name="endTime"
                  rules={[{ required: true, message: "請選擇下班時間" }]}
                >
                  <TimePicker format="HH:mm" minuteStep={5} />
                </Form.Item>
              </Space>
              <Form.Item
                label="彈性分鐘"
                name="flexMinutes"
                extra="允許員工提前或延後打卡的容許誤差（分鐘）"
              >
                <InputNumber
                  min={0}
                  max={120}
                  style={{ width: 120 }}
                  addonAfter="分鐘"
                />
              </Form.Item>
            </>
          )}
          {shiftType === "flexible" && (
            <Form.Item
              label="最低工時"
              name="minHours"
              rules={[{ required: true, message: "請輸入最低工時" }]}
            >
              <InputNumber
                min={1}
                max={24}
                step={0.5}
                style={{ width: 140 }}
                addonAfter="小時"
              />
            </Form.Item>
          )}
          <Form.Item
            label="設為預設班別"
            name="isDefault"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
