import { useState } from "react";
import {
  Card,
  Table,
  Tag,
  Space,
  Row,
  Col,
  Statistic,
  Select,
  DatePicker,
  Button,
  Modal,
  Input,
  Radio,
  Typography,
  message,
} from "antd";
import {
  WarningOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useAnomalies,
  useAnomalyStats,
  useResolveAnomaly,
} from "../api/hooks/useAnomalies";
import type { AnomalyRecord } from "../api/types";

const { RangePicker } = DatePicker;

const ANOMALY_TYPE_LABEL: Record<string, { label: string; color: string }> = {
  late: { label: "遲到", color: "orange" },
  early_leave: { label: "早退", color: "gold" },
  overtime: { label: "加班", color: "blue" },
  insufficient_hours: { label: "工時不足", color: "volcano" },
  wifi_anomaly: { label: "Wi-Fi 異常", color: "purple" },
  missing_clock_out: { label: "未打下班卡", color: "red" },
};

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  pending: { label: "待處理", color: "warning" },
  resolved: { label: "已處理", color: "success" },
  dismissed: { label: "已忽略", color: "default" },
  waived: { label: "已豁免", color: "processing" },
};

const SEVERITY_LABEL: Record<string, { label: string; color: string }> = {
  warning: { label: "一般", color: "warning" },
  critical: { label: "嚴重", color: "error" },
};

export default function AnomalyManagementPage() {
  const [page, setPage] = useState(1);
  const [anomalyType, setAnomalyType] = useState<string | undefined>();
  const [status, setStatus] = useState<string | undefined>("pending");
  const [dateRange, setDateRange] = useState<[string, string] | undefined>();
  const [resolveModal, setResolveModal] = useState<AnomalyRecord | null>(null);
  const [resolutionType, setResolutionType] = useState("approve");
  const [resolutionNote, setResolutionNote] = useState("");

  const queryParams = {
    anomalyType,
    status,
    startDate: dateRange?.[0],
    endDate: dateRange?.[1],
    page,
    limit: 20,
  };

  const { data, isLoading } = useAnomalies(queryParams);
  const { data: stats } = useAnomalyStats(dateRange?.[0], dateRange?.[1]);
  const resolveMutation = useResolveAnomaly();

  const handleResolve = async () => {
    if (!resolveModal) return;
    try {
      await resolveMutation.mutateAsync({
        id: resolveModal.id,
        resolutionType,
        note: resolutionNote || undefined,
      });
      message.success("異常已處理");
      setResolveModal(null);
      setResolutionNote("");
    } catch {
      message.error("處理失敗");
    }
  };

  const columns: ColumnsType<AnomalyRecord> = [
    {
      title: "日期",
      dataIndex: "date",
      width: 110,
      render: (v) => dayjs(v).format("YYYY-MM-DD"),
    },
    { title: "員工編號", dataIndex: "empNo", width: 100 },
    { title: "姓名", dataIndex: "employeeName", width: 100 },
    {
      title: "類型",
      dataIndex: "anomalyType",
      width: 120,
      render: (v: string) => {
        const cfg = ANOMALY_TYPE_LABEL[v] ?? {
          label: v,
          color: "default",
        };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: "嚴重程度",
      dataIndex: "severity",
      width: 90,
      render: (v: string) => {
        const cfg = SEVERITY_LABEL[v] ?? { label: v, color: "default" };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: "說明",
      dataIndex: "description",
      ellipsis: true,
    },
    {
      title: "狀態",
      dataIndex: "status",
      width: 90,
      render: (v: string) => {
        const cfg = STATUS_LABEL[v] ?? { label: v, color: "default" };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
    {
      title: "操作",
      width: 100,
      render: (_, record) =>
        record.status === "pending" ? (
          <Button
            size="small"
            type="primary"
            onClick={() => {
              setResolveModal(record);
              setResolutionType("approve");
              setResolutionNote("");
            }}
          >
            處理
          </Button>
        ) : (
          <span style={{ color: "#999" }}>
            {record.resolutionType === "approve"
              ? "已核准"
              : record.resolutionType === "dismiss"
                ? "已忽略"
                : "已豁免"}
          </span>
        ),
    },
  ];

  return (
    <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        異常管理
      </Typography.Title>
      {/* 統計卡片 */}
      <Row gutter={16}>
        <Col span={6}>
          <Card>
            <Statistic
              title="待處理"
              value={stats?.totalPending ?? 0}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: "#faad14" }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="已處理"
              value={stats?.totalResolved ?? 0}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: "#52c41a" }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="遲到"
              value={stats?.byType?.late?.total ?? 0}
              prefix={<WarningOutlined />}
              valueStyle={{ color: "#fa8c16" }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="早退"
              value={stats?.byType?.early_leave?.total ?? 0}
              prefix={<WarningOutlined />}
              valueStyle={{ color: "#fadb14" }}
            />
          </Card>
        </Col>
      </Row>

      {/* 篩選 */}
      <Card>
        <Space wrap>
          <RangePicker
            onChange={(_, dateStrings) => {
              if (dateStrings[0] && dateStrings[1]) {
                setDateRange([dateStrings[0], dateStrings[1]]);
              } else {
                setDateRange(undefined);
              }
              setPage(1);
            }}
          />
          <Select
            placeholder="異常類型"
            allowClear
            style={{ width: 140 }}
            value={anomalyType}
            onChange={(v) => {
              setAnomalyType(v);
              setPage(1);
            }}
            options={Object.entries(ANOMALY_TYPE_LABEL).map(
              ([key, { label }]) => ({
                value: key,
                label,
              }),
            )}
          />
          <Select
            placeholder="狀態"
            allowClear
            style={{ width: 120 }}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={Object.entries(STATUS_LABEL).map(([key, { label }]) => ({
              value: key,
              label,
            }))}
          />
        </Space>
      </Card>

      {/* 列表 */}
      <Card>
        <Table<AnomalyRecord>
          columns={columns}
          dataSource={data?.data ?? []}
          rowKey="id"
          loading={isLoading}
          pagination={{
            current: page,
            total: data?.meta?.total ?? 0,
            pageSize: 20,
            onChange: setPage,
            showTotal: (total) => `共 ${total} 筆`,
          }}
          size="small"
        />
      </Card>

      {/* 處理 Modal */}
      <Modal
        title="處理異常"
        open={!!resolveModal}
        onCancel={() => setResolveModal(null)}
        onOk={handleResolve}
        confirmLoading={resolveMutation.isPending}
        okText="確認"
        cancelText="取消"
      >
        {resolveModal && (
          <Space direction="vertical" style={{ width: "100%" }}>
            <div>
              <strong>員工：</strong>
              {resolveModal.employeeName} ({resolveModal.empNo})
            </div>
            <div>
              <strong>日期：</strong>
              {resolveModal.date}
            </div>
            <div>
              <strong>類型：</strong>
              {ANOMALY_TYPE_LABEL[resolveModal.anomalyType]?.label ??
                resolveModal.anomalyType}
            </div>
            <div>
              <strong>說明：</strong>
              {resolveModal.description}
            </div>
            <div style={{ marginTop: 16 }}>
              <strong>處理方式：</strong>
              <Radio.Group
                value={resolutionType}
                onChange={(e) => setResolutionType(e.target.value)}
                style={{ marginTop: 8 }}
              >
                <Radio value="approve">核准（確認異常）</Radio>
                <Radio value="dismiss">忽略（非實際異常）</Radio>
                <Radio value="waive">豁免（特殊狀況免計）</Radio>
              </Radio.Group>
            </div>
            <div style={{ marginTop: 16 }}>
              <strong>備註：</strong>
              <Input.TextArea
                rows={3}
                value={resolutionNote}
                onChange={(e) => setResolutionNote(e.target.value)}
                placeholder="選填"
              />
            </div>
          </Space>
        )}
      </Modal>
    </Space>
  );
}
