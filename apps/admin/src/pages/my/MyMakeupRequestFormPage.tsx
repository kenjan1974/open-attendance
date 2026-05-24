import {
  Card,
  Form,
  DatePicker,
  Input,
  Button,
  Radio,
  Select,
  Space,
  message,
} from "antd";
import { useNavigate } from "react-router-dom";
import { useCreateMakeupRequest } from "../../api/hooks/useMakeupRequests";
import dayjs from "dayjs";
import { useState } from "react";

const { TextArea } = Input;

const CLOCK_IN_TIMES = [
  { value: "08:30", label: "08:30（標準上班）" },
  { value: "14:00", label: "14:00（上午半天假後）" },
];
const CLOCK_OUT_TIMES = [
  { value: "12:30", label: "12:30（下午半天假）" },
  { value: "18:00", label: "18:00（標準下班）" },
];

export default function MyMakeupRequestFormPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const createMutation = useCreateMakeupRequest();
  const [type, setType] = useState<"clock_in" | "clock_out">("clock_in");

  const disabledDate = (current: dayjs.Dayjs) => {
    // 只允許 3 天內（不含未來日期）
    const today = dayjs().endOf("day");
    const threeDaysAgo = dayjs().subtract(3, "day").startOf("day");
    return current.isAfter(today) || current.isBefore(threeDaysAgo);
  };

  const handleSubmit = async (values: Record<string, unknown>) => {
    const payload = {
      date: (values.date as dayjs.Dayjs).format("YYYY-MM-DD"),
      makeupTime: values.makeupTime as string,
      type: values.type as "clock_in" | "clock_out",
      reason: (values.reason as string) || undefined,
    };

    try {
      await createMutation.mutateAsync(payload);
      message.success("補卡申請已送出");
      navigate("/my/makeup-requests");
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      message.error(error?.response?.data?.error || "送出失敗");
    }
  };

  return (
    <Card title="新增補卡申請" style={{ maxWidth: 640 }}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ type: "clock_in" }}
      >
        <Form.Item name="type" label="補卡類型" rules={[{ required: true }]}>
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            onChange={(e) => {
              setType(e.target.value);
              form.setFieldValue("makeupTime", undefined);
            }}
          >
            <Radio.Button value="clock_in">補上班卡</Radio.Button>
            <Radio.Button value="clock_out">補下班卡</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          name="date"
          label="補卡日期"
          rules={[{ required: true, message: "請選擇日期" }]}
          extra="僅限 3 天內的日期"
        >
          <DatePicker style={{ width: "100%" }} disabledDate={disabledDate} />
        </Form.Item>

        <Form.Item
          name="makeupTime"
          label="補卡時間"
          rules={[{ required: true, message: "請選擇時段" }]}
          extra={
            type === "clock_in"
              ? "上班卡僅限 08:30（標準）或 14:00（上午半天假後）"
              : "下班卡僅限 12:30（下午半天假）或 18:00（標準）"
          }
        >
          <Select
            placeholder="請選擇時段"
            options={type === "clock_in" ? CLOCK_IN_TIMES : CLOCK_OUT_TIMES}
          />
        </Form.Item>

        <Form.Item name="reason" label="原因">
          <TextArea rows={3} placeholder="請輸入補卡原因（建議填寫）" />
        </Form.Item>

        <Form.Item>
          <Space>
            <Button onClick={() => navigate("/my/makeup-requests")}>
              取消
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={createMutation.isPending}
            >
              送出申請
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </Card>
  );
}
