import { useState } from "react";
import { Button, Card, DatePicker, Form, Input, Modal, Popconfirm, Select, Space, Table, Typography, message } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useDepartments } from "../api/hooks/useDepartments";
import { useEmployees } from "../api/hooks/useEmployees";
import { useShifts } from "../api/hooks/useShifts";
import { useDeleteSchedule, useSchedules, useUpsertSchedule } from "../api/hooks/useSchedules";
import type { ScheduleAssignment } from "../api/types";

const { Text, Title } = Typography;

type FormValues = {
  employeeId: string;
  date: dayjs.Dayjs;
  shiftId: string;
  note?: string;
};

export default function SchedulesPage() {
  const [month, setMonth] = useState(dayjs());
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm<FormValues>();

  const departments = useDepartments();
  const employees = useEmployees({ page: 1, limit: 100, status: "active", departmentId });
  const shifts = useShifts();
  const schedules = useSchedules(month.year(), month.month() + 1, departmentId);
  const upsert = useUpsertSchedule();
  const remove = useDeleteSchedule();

  const employeeOptions = (employees.data?.data ?? []).map((employee) => ({
    value: employee.id,
    label: `${employee.empNo} ${employee.name}`,
  }));
  const shiftOptions = (shifts.data ?? []).map((shift) => ({
    value: shift.id,
    label: `${shift.name} ${shift.startTime ?? ""}-${shift.endTime ?? ""}`.trim(),
  }));

  const submit = async () => {
    const values = await form.validateFields();
    await upsert.mutateAsync({
      employeeId: values.employeeId,
      date: values.date.format("YYYY-MM-DD"),
      shiftId: values.shiftId,
      note: values.note || null,
    });
    message.success("排班已儲存");
    setModalOpen(false);
    form.resetFields();
  };

  const columns: ColumnsType<ScheduleAssignment> = [
    { title: "日期", dataIndex: "date", width: 120 },
    {
      title: "員工",
      width: 180,
      render: (_, record) => `${record.employee?.empNo ?? ""} ${record.employee?.name ?? ""}`.trim(),
    },
    {
      title: "部門",
      width: 140,
      render: (_, record) => record.employee?.department?.name ?? "-",
    },
    {
      title: "班別",
      width: 180,
      render: (_, record) => record.shift?.name ?? "-",
    },
    {
      title: "時間",
      width: 140,
      render: (_, record) => `${record.shift?.startTime ?? ""}-${record.shift?.endTime ?? ""}`,
    },
    { title: "備註", dataIndex: "note", render: (value: string | null) => value ?? "-" },
    {
      title: "操作",
      width: 90,
      render: (_, record) => (
        <Popconfirm
          title="確定刪除此排班？"
          okText="刪除"
          cancelText="取消"
          okButtonProps={{ danger: true }}
          onConfirm={async () => {
            await remove.mutateAsync(record.id);
            message.success("排班已刪除");
          }}
        >
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size={20} style={{ width: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
          <div>
            <Title level={3} style={{ marginBottom: 4 }}>
              排班管理
            </Title>
            <Text type="secondary">依月份指派員工每日班別</Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setModalOpen(true)}>
            新增 / 更新排班
          </Button>
        </div>

        <Card>
          <Space size={16} wrap style={{ marginBottom: 16 }}>
            <DatePicker picker="month" value={month} onChange={(value) => value && setMonth(value)} allowClear={false} />
            <Select
              allowClear
              placeholder="全部部門"
              style={{ width: 220 }}
              value={departmentId}
              onChange={setDepartmentId}
              options={(departments.data ?? []).map((department) => ({ value: department.id, label: department.name }))}
            />
          </Space>
          <Table
            rowKey="id"
            columns={columns}
            dataSource={schedules.data ?? []}
            loading={schedules.isLoading}
            pagination={{ pageSize: 20 }}
          />
        </Card>
      </Space>

      <Modal
        title="新增 / 更新排班"
        open={modalOpen}
        onOk={submit}
        onCancel={() => setModalOpen(false)}
        okText="儲存"
        cancelText="取消"
        confirmLoading={upsert.isPending}
        width={520}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }} initialValues={{ date: dayjs() }}>
          <Form.Item label="員工" name="employeeId" rules={[{ required: true, message: "請選擇員工" }]}>
            <Select showSearch optionFilterProp="label" options={employeeOptions} />
          </Form.Item>
          <Form.Item label="日期" name="date" rules={[{ required: true, message: "請選擇日期" }]}>
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="班別" name="shiftId" rules={[{ required: true, message: "請選擇班別" }]}>
            <Select options={shiftOptions} />
          </Form.Item>
          <Form.Item label="備註" name="note">
            <Input maxLength={200} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
