import {
  Card,
  Form,
  DatePicker,
  TimePicker,
  Input,
  Button,
  Radio,
  Space,
  message,
} from "antd";
import { useNavigate } from "react-router-dom";
import { useCreateOvertimeRequest } from "../../api/hooks/useOvertimeRequests";
import dayjs from "dayjs";

const { TextArea } = Input;

export default function MyOvertimeRequestFormPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const createMutation = useCreateOvertimeRequest();

  const handleSubmit = async (values: Record<string, unknown>) => {
    const date = values.date as dayjs.Dayjs;
    const startTime = values.startTime as dayjs.Dayjs;
    const endTime = values.endTime as dayjs.Dayjs;
    const hours = endTime.diff(startTime, "hour", true);

    const payload = {
      date: date.format("YYYY-MM-DD"),
      startTime: startTime.format("HH:mm"),
      endTime: endTime.format("HH:mm"),
      hours: Math.round(hours * 10) / 10,
      overtimeType: values.overtimeType as "weekend" | "holiday" | "typhoon",
      reason: (values.reason as string) || undefined,
    };

    try {
      await createMutation.mutateAsync(payload);
      message.success("加班申請已送出");
      navigate("/my/overtime-requests");
    } catch (err: unknown) {
      const error = err as { response?: { data?: { error?: string } } };
      message.error(error?.response?.data?.error || "送出失敗");
    }
  };

  return (
    <Card title="新增加班申請" style={{ maxWidth: 640 }}>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        initialValues={{ overtimeType: "weekend" }}
      >
        <Form.Item
          name="overtimeType"
          label="加班類型"
          rules={[{ required: true }]}
        >
          <Radio.Group optionType="button" buttonStyle="solid">
            <Radio.Button value="weekend">週末加班</Radio.Button>
            <Radio.Button value="holiday">假日加班</Radio.Button>
            <Radio.Button value="typhoon">颱風加班</Radio.Button>
          </Radio.Group>
        </Form.Item>

        <Form.Item
          name="date"
          label="加班日期"
          rules={[{ required: true, message: "請選擇日期" }]}
        >
          <DatePicker style={{ width: "100%" }} />
        </Form.Item>

        <Space style={{ width: "100%" }} size="middle">
          <Form.Item
            name="startTime"
            label="起始時間"
            rules={[{ required: true, message: "請選擇" }]}
          >
            <TimePicker format="HH:mm" minuteStep={30} />
          </Form.Item>
          <Form.Item
            name="endTime"
            label="結束時間"
            rules={[{ required: true, message: "請選擇" }]}
          >
            <TimePicker format="HH:mm" minuteStep={30} />
          </Form.Item>
        </Space>

        <Form.Item name="reason" label="加班原因">
          <TextArea rows={3} placeholder="請輸入加班原因（選填）" />
        </Form.Item>

        <Form.Item>
          <Space>
            <Button onClick={() => navigate("/my/overtime-requests")}>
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
