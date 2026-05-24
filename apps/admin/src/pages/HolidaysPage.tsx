import { useState } from "react";
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  DatePicker,
  Row,
  Col,
  Tabs,
  Tag,
  Alert,
  Space,
  message,
} from "antd";
import {
  PlusOutlined,
  DeleteOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useHolidays,
  useCreateHoliday,
  useDeleteHoliday,
  useInitNationalHolidays,
} from "../api/hooks/useHolidays";
import {
  calcTaiwanNationalHolidays,
  type TaiwanHolidaysResult,
} from "../utils/taiwanHolidays";
import type { Holiday, CreateHolidayPayload } from "../api/types";

const CURRENT_YEAR = dayjs().year();
const TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  national_holiday: { label: "國定假日", color: "red" },
  company_holiday: { label: "公司假日", color: "orange" },
  makeup_workday: { label: "補班日", color: "blue" },
};

function HolidayTable({
  year,
  initWarnings,
}: {
  year: number;
  initWarnings?: TaiwanHolidaysResult | null;
}) {
  const { data: holidays = [], isLoading } = useHolidays(year);
  const create = useCreateHoliday();
  const remove = useDeleteHoliday();

  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const onOk = async () => {
    const values = await form.validateFields();
    const payload: CreateHolidayPayload = {
      ...values,
      date: (values.date as dayjs.Dayjs).format("YYYY-MM-DD"),
    };
    try {
      await create.mutateAsync(payload);
      message.success("假日已新增");
      setModalOpen(false);
      form.resetFields();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { error?: string } } })
        ?.response?.data?.error;
      message.error(msg || "新增失敗");
    }
  };

  const onDelete = (h: Holiday) => {
    Modal.confirm({
      title: `確定刪除「${h.name}」？`,
      okText: "刪除",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        try {
          await remove.mutateAsync(h.id);
          message.success("已刪除");
        } catch {
          message.error("刪除失敗");
        }
      },
    });
  };

  const columns: ColumnsType<Holiday> = [
    { title: "日期", dataIndex: "date", width: 120 },
    { title: "名稱", dataIndex: "name" },
    {
      title: "類型",
      dataIndex: "type",
      width: 110,
      render: (v: string) => {
        const cfg = TYPE_CONFIG[v];
        return <Tag color={cfg?.color}>{cfg?.label ?? v}</Tag>;
      },
    },
    {
      title: "操作",
      width: 80,
      render: (_, record) => (
        <Button
          type="link"
          danger
          icon={<DeleteOutlined />}
          size="small"
          onClick={() => onDelete(record)}
        >
          刪除
        </Button>
      ),
    },
  ];

  return (
    <>
      <Row justify="end" style={{ marginBottom: 16 }}>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => setModalOpen(true)}
        >
          新增假日
        </Button>
      </Row>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={holidays}
        loading={isLoading}
        pagination={false}
        size="middle"
      />

      {initWarnings && initWarnings.warnings.length > 0 && (
        <Space direction="vertical" style={{ marginTop: 16, width: "100%" }}>
          {initWarnings.warnings.map((w, i) => (
            <Alert key={i} type="warning" showIcon message={w} />
          ))}
        </Space>
      )}

      <Modal
        title="新增假日"
        open={modalOpen}
        onOk={onOk}
        onCancel={() => setModalOpen(false)}
        okText="新增"
        cancelText="取消"
        confirmLoading={create.isPending}
        width={380}
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item label="日期" name="date" rules={[{ required: true }]}>
            <DatePicker
              style={{ width: "100%" }}
              disabledDate={(d) => d.year() !== year}
              defaultPickerValue={dayjs(`${year}-01-01`)}
            />
          </Form.Item>
          <Form.Item label="名稱" name="name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item label="類型" name="type" rules={[{ required: true }]}>
            <Select
              options={[
                { value: "national_holiday", label: "國定假日" },
                { value: "company_holiday", label: "公司假日" },
                { value: "makeup_workday", label: "補班日" },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

export default function HolidaysPage() {
  const nextYear = CURRENT_YEAR + 1;
  const [activeYear, setActiveYear] = useState(CURRENT_YEAR);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [preview, setPreview] = useState<TaiwanHolidaysResult | null>(null);
  const [initWarnings, setInitWarnings] = useState<TaiwanHolidaysResult | null>(
    null,
  );

  const initMutation = useInitNationalHolidays();

  const onClickInit = () => {
    const result = calcTaiwanNationalHolidays(nextYear);
    setPreview(result);
    setConfirmOpen(true);
  };

  const onConfirmInit = async () => {
    if (!preview) return;
    try {
      const payload = preview.toAdd.map((h) => ({
        date: h.date,
        name: h.name,
        type: "national_holiday" as const,
      }));
      const result = await initMutation.mutateAsync({
        year: nextYear,
        holidays: payload,
      });
      message.success(
        `已初始化 ${nextYear} 年度國定假日，共新增 ${result?.imported ?? payload.length} 筆`,
      );
      setInitWarnings(preview);
      setActiveYear(nextYear);
      setConfirmOpen(false);
      setPreview(null);
    } catch {
      message.error("初始化失敗");
    }
  };

  const tabItems = [CURRENT_YEAR - 1, CURRENT_YEAR, nextYear].map((y) => ({
    key: String(y),
    label: `${y} 年`,
    children: (
      <HolidayTable
        year={y}
        initWarnings={y === nextYear ? initWarnings : null}
      />
    ),
  }));

  return (
    <div>
      <Row align="middle" style={{ marginBottom: 16 }}>
        <Col flex="auto">
          <div style={{ fontSize: 20, fontWeight: 600 }}>行事曆管理</div>
        </Col>
        <Col>
          <Button
            type="primary"
            icon={<CalendarOutlined />}
            onClick={onClickInit}
            loading={initMutation.isPending}
          >
            初始化 {nextYear} 年國定假日
          </Button>
        </Col>
      </Row>

      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Tabs
          activeKey={String(activeYear)}
          onChange={(k) => setActiveYear(Number(k))}
          items={tabItems}
        />
      </div>

      {/* 確認視窗 */}
      <Modal
        title={`初始化 ${nextYear} 年度國定假日`}
        open={confirmOpen}
        onOk={onConfirmInit}
        onCancel={() => setConfirmOpen(false)}
        okText="確認初始化"
        cancelText="取消"
        confirmLoading={initMutation.isPending}
        width={520}
      >
        <Space direction="vertical" style={{ width: "100%", marginTop: 8 }}>
          <Alert
            type="warning"
            showIcon
            message={`此操作將刪除 ${nextYear} 年度所有現有國定假日並重新寫入，請確認後再執行。`}
          />

          {preview && preview.toAdd.length > 0 && (
            <div>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>
                將新增（{preview.toAdd.length} 筆）：
              </div>
              <ul style={{ margin: 0, paddingLeft: 20, lineHeight: "1.8em" }}>
                {preview.toAdd.map((h) => (
                  <li key={h.date}>
                    {h.date}
                    {"　"}
                    {h.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview && preview.weekendSkipped.length > 0 && (
            <Alert
              type="info"
              showIcon
              message="以下節日遇週末，本次不新增"
              description={
                <ul
                  style={{
                    margin: "4px 0 0",
                    paddingLeft: 20,
                    lineHeight: "1.8em",
                  }}
                >
                  {preview.weekendSkipped.map((h) => (
                    <li key={h.date}>
                      {h.date}
                      {"　"}
                      {h.name}（請另行設定補假或補班日）
                    </li>
                  ))}
                </ul>
              }
            />
          )}

          <Alert
            type="info"
            showIcon
            message={`清明節（時間不固定）未列入，請確認 ${nextYear} 年清明節日期後手動新增。`}
          />
        </Space>
      </Modal>
    </div>
  );
}
