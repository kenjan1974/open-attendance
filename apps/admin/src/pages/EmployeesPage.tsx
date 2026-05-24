import { useState, useRef } from "react";
import {
  Table,
  Button,
  Space,
  Drawer,
  Form,
  Input,
  Select,
  DatePicker,
  Row,
  Col,
  Tag,
  Modal,
  message,
  Pagination,
  Tooltip,
  Switch,
  InputNumber,
} from "antd";
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  StopOutlined,
  PlayCircleOutlined,
  LinkOutlined,
  DisconnectOutlined,
  CrownOutlined,
  UserSwitchOutlined,
  ClockCircleOutlined,
  KeyOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useEmployees,
  useCreateEmployee,
  useUpdateEmployee,
  useDeactivateEmployee,
  useReactivateEmployee,
  useSetDeputy,
  useRemoveDeputy,
} from "../api/hooks/useEmployees";
import { useRequestEmployeePasswordReset } from "../api/hooks/useRequestEmployeePasswordReset";
import { useDepartments } from "../api/hooks/useDepartments";
import { useShifts } from "../api/hooks/useShifts";
import apiClient from "../api/client";
import type { Employee, QueryEmployeesParams } from "../api/types";

const ROLE_LABEL: Record<number, string> = {
  1: "管理員",
  2: "員工",
  3: "人事",
  4: "會計",
  99: "老闆",
};
const ROLE_COLOR: Record<number, string> = {
  1: "blue",
  2: "default",
  3: "cyan",
  4: "magenta",
  99: "gold",
};

// 開發期間用固定 employee ID，Phase 2 改從 JWT 取
const DEV_EMP_ID = import.meta.env.VITE_DEV_EMPLOYEE_ID as string | undefined;

export default function EmployeesPage() {
  const [params, setParams] = useState<QueryEmployeesParams>({
    page: 1,
    limit: 20,
  });
  const { data, isLoading } = useEmployees(params);
  const { data: deptData = [] } = useDepartments();
  const { data: shiftData = [] } = useShifts();
  const create = useCreateEmployee();
  const update = useUpdateEmployee();
  const deactivate = useDeactivateEmployee();
  const reactivate = useReactivateEmployee();
  const setDeputy = useSetDeputy();
  const removeDeputy = useRemoveDeputy();
  const requestPasswordReset = useRequestEmployeePasswordReset();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form] = Form.useForm();
  const [searchVal, setSearchVal] = useState("");
  const [deputyModal, setDeputyModal] = useState<Employee | null>(null);
  const [deputyValue, setDeputyValue] = useState<string | undefined>();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const deptOptions = deptData.map((d) => ({ value: d.id, label: d.name }));
  const shiftOptions = shiftData.map((s) => ({ value: s.id, label: s.name }));

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    setDrawerOpen(true);
  };
  const openEdit = (emp: Employee) => {
    setEditing(emp);
    form.setFieldsValue({
      ...emp,
      hireDate: emp.hireDate ? dayjs(emp.hireDate) : null,
      monthlySalary:
        emp.monthlySalary != null && emp.monthlySalary !== ""
          ? Number(emp.monthlySalary)
          : null,
    });
    setDrawerOpen(true);
  };

  const onSave = async () => {
    const values = await form.validateFields();
    const payload = {
      ...values,
      hireDate: (values.hireDate as dayjs.Dayjs)?.format("YYYY-MM-DD"),
    };
    try {
      if (editing) {
        const { password: _, ...updatePayload } = payload;
        void _;
        await update.mutateAsync({ id: editing.id, ...updatePayload });
        message.success("員工資料已更新");
      } else {
        await create.mutateAsync(payload);
        message.success("員工已建立");
      }
      setDrawerOpen(false);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      message.error(msg || "操作失敗");
    }
  };

  const onDeactivate = (emp: Employee) => {
    Modal.confirm({
      title: `確定要停用「${emp.name}」？`,
      content: "停用後該員工將無法登入。",
      okText: "停用",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await deactivate.mutateAsync(emp.id);
          message.success("員工已停用");
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "操作失敗");
        }
      },
    });
  };

  const onReactivate = (emp: Employee) => {
    Modal.confirm({
      title: `確定要啟用「${emp.name}」？`,
      content: "啟用後該員工可重新登入。",
      okText: "啟用",
      cancelText: "取消",
      onOk: async () => {
        try {
          await reactivate.mutateAsync(emp.id);
          message.success("員工已啟用");
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "操作失敗");
        }
      },
    });
  };

  const onGenerateBindingCode = async (emp: Employee) => {
    try {
      const { data } = await apiClient.post<{
        success: boolean;
        data: { code: string; expiresAt: string };
      }>("/auth/line/binding-code", { employeeId: emp.id });
      const code = data.data.code;
      Modal.success({
        title: `LINE 綁定碼（${emp.name}）`,
        content: (
          <div>
            <p
              style={{
                fontSize: 28,
                fontWeight: "bold",
                textAlign: "center",
                letterSpacing: 8,
                margin: "16px 0",
              }}
            >
              {code}
            </p>
            <p style={{ color: "#888" }}>
              請讓員工在 APP 的 LINE 綁定頁面輸入此綁定碼。
            </p>
            <p style={{ color: "#888" }}>綁定碼有效期為 5 分鐘。</p>
          </div>
        ),
        okText: "確定",
      });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      message.error(msg || "產生綁定碼失敗");
    }
  };

  const onRequestPasswordReset = (emp: Employee) => {
    if (!emp.email) {
      message.warning("該員工尚未設定電子信箱，請先於編輯資料補上 email");
      return;
    }

    Modal.confirm({
      title: `確定要重設「${emp.name}」的密碼？`,
      content: `將寄送重設連結到 ${emp.email}，連結 1 小時內有效。`,
      okText: "寄送重設信",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await requestPasswordReset.mutateAsync({ employeeId: emp.id });
          message.success("重設信已寄出");
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "重設信寄送失敗");
        }
      },
    });
  };

  const onUnbindLine = (emp: Employee) => {
    Modal.confirm({
      title: `確定要解除「${emp.name}」的 LINE 綁定？`,
      content: "解除後該員工將無法使用 LINE 登入。",
      okText: "解除綁定",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await update.mutateAsync({
            id: emp.id,
            lineUserId: null,
            lineDisplayName: null,
            lineBindingAt: null,
          });
          message.success("LINE 綁定已解除");
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "操作失敗");
        }
      },
    });
  };

  const onUnbindSocial = (emp: Employee, provider: "google" | "apple") => {
    const label = provider === "google" ? "Google" : "Apple";
    Modal.confirm({
      title: `確定要解除「${emp.name}」的 ${label} 綁定？`,
      content: `解除後該員工將無法使用 ${label} 登入。`,
      okText: "解除綁定",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await update.mutateAsync(
            provider === "google"
              ? {
                  id: emp.id,
                  googleId: null,
                  googleEmail: null,
                  googleBindingAt: null,
                }
              : {
                  id: emp.id,
                  appleId: null,
                  appleEmail: null,
                  appleBindingAt: null,
                },
          );
          message.success(`${label} 綁定已解除`);
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { error?: string } } })
            ?.response?.data?.error;
          message.error(msg || "操作失敗");
        }
      },
    });
  };

  const openDeputyModal = (emp: Employee) => {
    setDeputyModal(emp);
    setDeputyValue(emp.deputyId ?? undefined);
  };

  const onDeputySave = async () => {
    if (!deputyModal) return;
    try {
      if (deputyValue) {
        await setDeputy.mutateAsync({
          id: deputyModal.id,
          deputyId: deputyValue,
        });
        message.success("代理人已設定");
      } else {
        await removeDeputy.mutateAsync(deputyModal.id);
        message.success("代理人已移除");
      }
      setDeputyModal(null);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      message.error(msg || "操作失敗");
    }
  };

  const employeeOptions = (data?.data ?? [])
    .filter((e) => e.status === "active")
    .map((e) => ({ value: e.id, label: `${e.name}（${e.empNo}）` }));

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchVal(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setParams((p) => ({ ...p, page: 1, search: val || undefined }));
    }, 400);
  };

  const columns: ColumnsType<Employee> = [
    { title: "員工編號", dataIndex: "empNo", width: 110 },
    {
      title: "姓名",
      dataIndex: "name",
      width: 160,
      render: (name: string, record: Employee) => (
        <Space size={4} wrap>
          <span>{name}</span>
          {record.isTopManager && (
            <Tag color="gold" icon={<CrownOutlined />}>
              最高主管
            </Tag>
          )}
          {record.noClockRequired && (
            <Tag color="purple" icon={<ClockCircleOutlined />}>
              免打卡
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: "部門",
      dataIndex: ["department", "name"],
      render: (v) => v ?? "—",
    },
    { title: "職稱", dataIndex: "position", render: (v) => v ?? "—" },
    { title: "到職日", dataIndex: "hireDate", width: 110 },
    {
      title: "角色",
      dataIndex: "role",
      width: 80,
      render: (v: number) => (
        <Tag color={ROLE_COLOR[v]}>{ROLE_LABEL[v] ?? v}</Tag>
      ),
    },
    {
      title: "免打卡",
      dataIndex: "noClockRequired",
      width: 75,
      render: (v: boolean) =>
        v ? <Tag color="purple">免打卡</Tag> : <Tag color="default">否</Tag>,
    },
    {
      title: "月薪",
      dataIndex: "monthlySalary",
      width: 110,
      render: (v: string | number | null) =>
        v != null && v !== "" ? `NT$ ${Number(v).toLocaleString()}` : "—",
    },
    {
      title: "LINE",
      dataIndex: "lineUserId",
      width: 70,
      render: (v: string | null) => (
        <Tag color={v ? "green" : "default"}>{v ? "已綁定" : "未綁定"}</Tag>
      ),
    },
    {
      title: "Google",
      dataIndex: "googleId",
      width: 85,
      render: (v: string | null) => (
        <Tag color={v ? "blue" : "default"}>{v ? "已綁定" : "未綁定"}</Tag>
      ),
    },
    {
      title: "Apple",
      dataIndex: "appleId",
      width: 80,
      render: (v: string | null) => (
        <Tag color={v ? "purple" : "default"}>{v ? "已綁定" : "未綁定"}</Tag>
      ),
    },
    {
      title: "狀態",
      dataIndex: "status",
      width: 70,
      render: (v: string) => (
        <Tag color={v === "active" ? "success" : "error"}>
          {v === "active" ? "在職" : "停用"}
        </Tag>
      ),
    },
    {
      title: "操作",
      width: 410,
      render: (_, record) => (
        <Space wrap>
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
            icon={<UserSwitchOutlined />}
            size="small"
            onClick={() => openDeputyModal(record)}
          >
            代理人
          </Button>
          <Button
            type="link"
            icon={<KeyOutlined />}
            size="small"
            loading={requestPasswordReset.isPending}
            onClick={() => onRequestPasswordReset(record)}
          >
            重設密碼
          </Button>
          {record.lineUserId ? (
            <Button
              type="link"
              icon={<DisconnectOutlined />}
              size="small"
              style={{ color: "#faad14" }}
              onClick={() => onUnbindLine(record)}
            >
              解綁
            </Button>
          ) : (
            record.status === "active" && (
              <Button
                type="link"
                icon={<LinkOutlined />}
                size="small"
                style={{ color: "#06C755" }}
                onClick={() => onGenerateBindingCode(record)}
              >
                LINE綁定
              </Button>
            )
          )}
          {record.googleId && (
            <Button
              type="link"
              icon={<DisconnectOutlined />}
              size="small"
              style={{ color: "#1677ff" }}
              onClick={() => onUnbindSocial(record, "google")}
            >
              解綁G
            </Button>
          )}
          {record.appleId && (
            <Button
              type="link"
              icon={<DisconnectOutlined />}
              size="small"
              style={{ color: "#722ed1" }}
              onClick={() => onUnbindSocial(record, "apple")}
            >
              解綁A
            </Button>
          )}
          {record.status === "inactive" ? (
            <Button
              type="link"
              icon={<PlayCircleOutlined />}
              size="small"
              style={{ color: "#52c41a" }}
              onClick={() => onReactivate(record)}
            >
              啟用
            </Button>
          ) : (
            <Tooltip
              title={
                record.id === DEV_EMP_ID ? "不能停用自己的帳號" : undefined
              }
            >
              <Button
                type="link"
                danger
                icon={<StopOutlined />}
                size="small"
                disabled={record.id === DEV_EMP_ID}
                onClick={() => onDeactivate(record)}
              >
                停用
              </Button>
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        員工管理
      </div>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          <Col flex="auto">
            <Input
              prefix={<SearchOutlined />}
              placeholder="搜尋姓名 / 工號"
              style={{ maxWidth: 240 }}
              value={searchVal}
              onChange={handleSearchChange}
              onPressEnter={() => {
                if (debounceRef.current) clearTimeout(debounceRef.current);
                setParams((p) => ({
                  ...p,
                  page: 1,
                  search: searchVal || undefined,
                }));
              }}
              allowClear
              onClear={() => {
                if (debounceRef.current) clearTimeout(debounceRef.current);
                setParams((p) => ({ ...p, page: 1, search: undefined }));
              }}
            />
          </Col>
          <Col>
            <Select
              placeholder="選擇部門"
              style={{ width: 140 }}
              allowClear
              options={deptOptions}
              onChange={(v) =>
                setParams((p) => ({ ...p, page: 1, departmentId: v }))
              }
            />
          </Col>
          <Col>
            <Select
              placeholder="狀態"
              style={{ width: 100 }}
              allowClear
              options={[
                { value: "active", label: "在職" },
                { value: "inactive", label: "停用" },
              ]}
              onChange={(v) => setParams((p) => ({ ...p, page: 1, status: v }))}
            />
          </Col>
          <Col>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新增員工
            </Button>
          </Col>
        </Row>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={data?.data ?? []}
          loading={isLoading}
          pagination={false}
          size="middle"
        />
        <div style={{ marginTop: 16, textAlign: "right" }}>
          <Pagination
            current={params.page}
            pageSize={params.limit}
            total={data?.meta.total ?? 0}
            showTotal={(t) => `共 ${t} 筆`}
            showSizeChanger
            onChange={(page, limit) =>
              setParams((p) => ({ ...p, page, limit }))
            }
          />
        </div>
      </div>

      <Drawer
        title={editing ? "編輯員工" : "新增員工"}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={520}
        extra={
          <Space>
            <Button onClick={() => setDrawerOpen(false)}>取消</Button>
            <Button
              type="primary"
              onClick={onSave}
              loading={create.isPending || update.isPending}
            >
              儲存
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="員工編號"
                name="empNo"
                rules={[{ required: true }]}
              >
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="姓名" name="name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="電子信箱" name="email">
                <Input type="email" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="手機號碼" name="phone">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="部門" name="departmentId">
                <Select
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={deptOptions}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="職稱" name="position">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="到職日"
                name="hireDate"
                rules={[{ required: true }]}
              >
                <DatePicker style={{ width: "100%" }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="預設班別" name="shiftId">
                <Select allowClear options={shiftOptions} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="角色" name="role" initialValue={2}>
                <Select
                  options={[
                    { value: 2, label: "員工" },
                    { value: 1, label: "管理員" },
                    { value: 3, label: "人事" },
                    { value: 4, label: "會計" },
                    { value: 99, label: "老闆" },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="最高主管"
                name="isTopManager"
                valuePropName="checked"
                initialValue={false}
              >
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                label="免打卡員工"
                name="noClockRequired"
                valuePropName="checked"
                initialValue={false}
                tooltip="開啟後：不需打卡、不跑差勤異常、報表標記為免打卡；仍可申請請假／加班／補卡。"
              >
                <Switch />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                label="月薪"
                name="monthlySalary"
                tooltip="用於薪資輔助報表試算（日薪=月薪/30、時薪=月薪/240）"
              >
                <InputNumber
                  min={0}
                  precision={0}
                  style={{ width: "100%" }}
                  addonBefore="NT$"
                />
              </Form.Item>
            </Col>
          </Row>
          {!editing && (
            <Form.Item label="初始密碼" name="password">
              <Input.Password placeholder="至少 6 字元（選填）" />
            </Form.Item>
          )}
          {editing && (
            <div
              style={{
                marginTop: 16,
                padding: 16,
                background: "#f6ffed",
                borderRadius: 8,
                border: "1px solid #b7eb8f",
              }}
            >
              <div style={{ fontWeight: 600, marginBottom: 8 }}>
                LINE 綁定狀態
              </div>
              {editing.lineUserId ? (
                <div>
                  <Tag color="green">已綁定</Tag>
                  <span style={{ marginLeft: 8, color: "#666" }}>
                    {editing.lineDisplayName || editing.lineUserId}
                  </span>
                  <Button
                    type="link"
                    danger
                    size="small"
                    style={{ marginLeft: 8 }}
                    onClick={() => onUnbindLine(editing)}
                  >
                    解除綁定
                  </Button>
                </div>
              ) : (
                <div>
                  <Tag color="default">未綁定</Tag>
                  <Button
                    type="link"
                    size="small"
                    style={{ color: "#06C755", marginLeft: 8 }}
                    onClick={() => onGenerateBindingCode(editing)}
                  >
                    產生綁定碼
                  </Button>
                </div>
              )}
              <div style={{ fontWeight: 600, marginTop: 16, marginBottom: 8 }}>
                Google / Apple 綁定狀態
              </div>
              <Space direction="vertical" size={8}>
                <div>
                  <Tag color={editing.googleId ? "blue" : "default"}>
                    Google {editing.googleId ? "已綁定" : "未綁定"}
                  </Tag>
                  {editing.googleEmail && (
                    <span style={{ marginLeft: 8, color: "#666" }}>
                      {editing.googleEmail}
                    </span>
                  )}
                  {editing.googleId && (
                    <Button
                      type="link"
                      danger
                      size="small"
                      style={{ marginLeft: 8 }}
                      onClick={() => onUnbindSocial(editing, "google")}
                    >
                      解除綁定
                    </Button>
                  )}
                </div>
                <div>
                  <Tag color={editing.appleId ? "purple" : "default"}>
                    Apple {editing.appleId ? "已綁定" : "未綁定"}
                  </Tag>
                  {editing.appleEmail && (
                    <span style={{ marginLeft: 8, color: "#666" }}>
                      {editing.appleEmail}
                    </span>
                  )}
                  {editing.appleId && (
                    <Button
                      type="link"
                      danger
                      size="small"
                      style={{ marginLeft: 8 }}
                      onClick={() => onUnbindSocial(editing, "apple")}
                    >
                      解除綁定
                    </Button>
                  )}
                </div>
              </Space>
            </div>
          )}
        </Form>
      </Drawer>

      <Modal
        title={`設定代理人 — ${deputyModal?.name ?? ""}`}
        open={!!deputyModal}
        onCancel={() => setDeputyModal(null)}
        onOk={onDeputySave}
        okText="儲存"
        cancelText="取消"
        confirmLoading={setDeputy.isPending || removeDeputy.isPending}
      >
        <div style={{ marginTop: 16 }}>
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="選擇代理人（留空則移除）"
            style={{ width: "100%" }}
            value={deputyValue}
            onChange={setDeputyValue}
            options={employeeOptions.filter((e) => e.value !== deputyModal?.id)}
          />
        </div>
      </Modal>
    </div>
  );
}
