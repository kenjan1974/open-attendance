import { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  Radio,
  Select,
  Space,
  Spin,
  TimePicker,
  message,
} from "antd";
import { useNavigate } from "react-router-dom";
import { useLeaveTypes } from "../../api/hooks/useLeaveTypes";
import {
  useCreateLeaveRequest,
  useLeaveRequestPreview,
} from "../../api/hooks/useLeaveRequests";
import type {
  LeaveType,
  LeaveUnit,
  MiscarriageSubtype,
  PreviewLeaveRequestPayload,
} from "../../api/types";
import type { Dayjs } from "dayjs";

const { RangePicker } = DatePicker;
const { TextArea } = Input;

const FIXED_CONTINUOUS_CODES = new Set([
  "maternity_leave",
  "miscarriage_leave",
]);

const MISCARRIAGE_SUBTYPE_OPTIONS: Array<{
  value: MiscarriageSubtype;
  label: string;
}> = [
  { value: "over_3_months", label: "懷孕滿 3 個月以上流產" },
  { value: "between_2_and_3_months", label: "懷孕 2 個月以上未滿 3 個月流產" },
  { value: "under_2_months", label: "懷孕未滿 2 個月流產" },
];

interface LeaveRequestFormValues {
  leaveTypeId?: string;
  unit?: LeaveUnit;
  dateRange?: [Dayjs, Dayjs];
  startDate?: Dayjs;
  startTime?: Dayjs;
  endTime?: Dayjs;
  miscarriageSubtype?: MiscarriageSubtype;
  reason?: string;
}

function getApiErrorMessage(error: unknown, fallback: string) {
  const err = error as {
    response?: { data?: { error?: string; message?: string | string[] } };
  };
  const messageValue = err.response?.data?.error ?? err.response?.data?.message;
  if (Array.isArray(messageValue)) return messageValue[0] ?? fallback;
  if (typeof messageValue === "string" && messageValue.trim())
    return messageValue;
  return fallback;
}

export default function MyLeaveRequestFormPage() {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const { data: leaveTypes } = useLeaveTypes();
  const createMutation = useCreateLeaveRequest();
  const [selectedType, setSelectedType] = useState<LeaveType | null>(null);
  const [halfDayPeriod, setHalfDayPeriod] = useState<"am" | "pm">("am");

  const activeTypes = useMemo(
    () => (leaveTypes || []).filter((t) => t.isActive),
    [leaveTypes],
  );

  const unitOptions = useMemo(() => {
    if (!selectedType) return [];
    if (selectedType.code && FIXED_CONTINUOUS_CODES.has(selectedType.code)) {
      return [{ value: "day", label: "整天" }];
    }

    const opts: Array<{ value: LeaveUnit; label: string }> = [];
    if (selectedType.minUnit === "hour") {
      opts.push({ value: "hour", label: "小時" });
    }
    if (
      selectedType.minUnit === "hour" ||
      selectedType.minUnit === "half_day"
    ) {
      opts.push({ value: "half_day", label: "半天" });
    }
    opts.push({ value: "day", label: "整天" });
    return opts;
  }, [selectedType]);

  const unit = Form.useWatch("unit", form) as LeaveUnit | undefined;
  const dateRange = Form.useWatch("dateRange", form) as
    | [Dayjs, Dayjs]
    | undefined;
  const startDate = Form.useWatch("startDate", form) as Dayjs | undefined;
  const startTime = Form.useWatch("startTime", form) as Dayjs | undefined;
  const endTime = Form.useWatch("endTime", form) as Dayjs | undefined;
  const miscarriageSubtype = Form.useWatch("miscarriageSubtype", form) as
    | MiscarriageSubtype
    | undefined;

  const isFixedContinuousType = Boolean(
    selectedType?.code && FIXED_CONTINUOUS_CODES.has(selectedType.code),
  );
  const isSingleDateMode = isFixedContinuousType || unit === "hour";

  const previewPayload = useMemo<PreviewLeaveRequestPayload | undefined>(() => {
    if (!selectedType || !unit) return undefined;

    if (isFixedContinuousType) {
      if (!startDate) return undefined;
      if (selectedType.code === "miscarriage_leave" && !miscarriageSubtype) {
        return undefined;
      }

      return {
        leaveTypeId: selectedType.id,
        startDate: startDate.format("YYYY-MM-DD"),
        unit: "day",
        miscarriageSubtype,
      };
    }

    if (unit === "hour") {
      if (!startDate || !startTime || !endTime) return undefined;
      const singleDate = startDate.format("YYYY-MM-DD");
      return {
        leaveTypeId: selectedType.id,
        startDate: singleDate,
        endDate: singleDate,
        startTime: startTime.format("HH:mm"),
        endTime: endTime.format("HH:mm"),
        unit,
      };
    }

    if (!dateRange?.[0] || !dateRange?.[1]) return undefined;
    return {
      leaveTypeId: selectedType.id,
      startDate: dateRange[0].format("YYYY-MM-DD"),
      endDate: dateRange[1].format("YYYY-MM-DD"),
      startTime:
        unit === "half_day"
          ? halfDayPeriod === "am"
            ? "08:30"
            : "14:00"
          : undefined,
      endTime:
        unit === "half_day"
          ? halfDayPeriod === "am"
            ? "14:00"
            : "18:00"
          : undefined,
      unit,
    };
  }, [
    dateRange,
    endTime,
    halfDayPeriod,
    isFixedContinuousType,
    miscarriageSubtype,
    selectedType,
    startDate,
    startTime,
    unit,
  ]);

  const previewQuery = useLeaveRequestPreview(previewPayload);

  const handleTypeChange = (typeId: string) => {
    const leaveType = activeTypes.find((item) => item.id === typeId) || null;
    setSelectedType(leaveType);
    setHalfDayPeriod("am");

    form.setFieldsValue({
      unit:
        leaveType?.code && FIXED_CONTINUOUS_CODES.has(leaveType.code)
          ? "day"
          : leaveType?.minUnit,
      dateRange: undefined,
      startDate: undefined,
      startTime: undefined,
      endTime: undefined,
      miscarriageSubtype: undefined,
    });
  };

  const handleSubmit = async (values: LeaveRequestFormValues) => {
    if (!previewPayload || !previewQuery.data) {
      if (previewQuery.isFetching) {
        message.error("請稍候，系統正在重新計算請假資訊");
        return;
      }

      message.error(
        previewQuery.isError
          ? getApiErrorMessage(previewQuery.error, "請先修正請假條件")
          : "請先完成請假資訊預覽",
      );
      return;
    }

    try {
      await createMutation.mutateAsync({
        leaveTypeId: values.leaveTypeId as string,
        startDate: previewQuery.data.startDate,
        endDate: previewQuery.data.endDate,
        startTime: previewQuery.data.startTime ?? undefined,
        endTime: previewQuery.data.endTime ?? undefined,
        unit: previewQuery.data.unit,
        miscarriageSubtype: values.miscarriageSubtype,
        reason: values.reason?.trim() || undefined,
      });
      message.success("請假申請已送出");
      navigate("/my/leave-requests");
    } catch (error) {
      message.error(getApiErrorMessage(error, "送出失敗"));
    }
  };

  return (
    <Card title="新增請假申請" style={{ maxWidth: 640 }}>
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item
          name="leaveTypeId"
          label="假別"
          rules={[{ required: true, message: "請選擇假別" }]}
        >
          <Select placeholder="請選擇假別" onChange={handleTypeChange}>
            {activeTypes.map((leaveType) => (
              <Select.Option key={leaveType.id} value={leaveType.id}>
                {leaveType.name}
              </Select.Option>
            ))}
          </Select>
        </Form.Item>

        <Form.Item
          name="unit"
          label="請假單位"
          rules={[{ required: true, message: "請選擇單位" }]}
        >
          {!selectedType ? (
            <span style={{ color: "#bfbfbf", fontSize: 14 }}>請先選擇假別</span>
          ) : (
            <Radio.Group
              options={unitOptions}
              optionType="button"
              buttonStyle="solid"
            />
          )}
        </Form.Item>

        {selectedType?.code === "miscarriage_leave" && (
          <Form.Item
            name="miscarriageSubtype"
            label="流產假類型"
            rules={[{ required: true, message: "請選擇流產假類型" }]}
          >
            <Select
              placeholder="請選擇流產假類型"
              options={MISCARRIAGE_SUBTYPE_OPTIONS}
            />
          </Form.Item>
        )}

        {unit === "half_day" && (
          <Form.Item label="上午/下午">
            <Radio.Group
              value={halfDayPeriod}
              onChange={(event) => setHalfDayPeriod(event.target.value)}
              optionType="button"
              buttonStyle="solid"
              options={[
                { value: "am", label: "上午 (08:30~14:00，午休不計)" },
                { value: "pm", label: "下午 (14:00~18:00)" },
              ]}
            />
          </Form.Item>
        )}

        {isSingleDateMode ? (
          <Form.Item
            name="startDate"
            label={isFixedContinuousType ? "起始日" : "日期"}
            rules={[{ required: true, message: "請選擇日期" }]}
          >
            <DatePicker style={{ width: "100%" }} />
          </Form.Item>
        ) : (
          <Form.Item
            name="dateRange"
            label="日期範圍"
            rules={[{ required: true, message: "請選擇日期" }]}
          >
            <RangePicker style={{ width: "100%" }} />
          </Form.Item>
        )}

        {isFixedContinuousType && (
          <Form.Item label="結束日">
            <Input
              readOnly
              value={previewQuery.data?.endDate ?? ""}
              placeholder="選擇起始日後由系統自動帶出"
            />
          </Form.Item>
        )}

        {unit === "hour" && (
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
        )}

        {previewPayload && previewQuery.isFetching && (
          <Space style={{ marginBottom: 16 }}>
            <Spin size="small" />
            <span>正在預覽請假結果...</span>
          </Space>
        )}

        {previewPayload && previewQuery.isError && (
          <Alert
            style={{ marginBottom: 16 }}
            type="error"
            showIcon
            message={getApiErrorMessage(
              previewQuery.error,
              "請假條件不符合規則",
            )}
          />
        )}

        {previewQuery.data && (
          <Alert
            style={{ marginBottom: 16 }}
            type="info"
            showIcon
            message={`預覽：${previewQuery.data.startDate} ~ ${previewQuery.data.endDate}`}
            description={`共 ${previewQuery.data.hours} 小時，扣抵 ${previewQuery.data.chargeDays} 天，工作日 ${previewQuery.data.workDays} 天，${previewQuery.data.requiresApproval ? "需簽核" : "免簽核"}`}
          />
        )}

        <Form.Item name="reason" label="事由">
          <TextArea rows={3} placeholder="請輸入請假事由（選填）" />
        </Form.Item>

        <Form.Item>
          <Space>
            <Button onClick={() => navigate("/my/leave-requests")}>取消</Button>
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
