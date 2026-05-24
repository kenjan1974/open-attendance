import { useState } from "react";
import {
  Card,
  DatePicker,
  Table,
  Tag,
  Space,
  Row,
  Col,
  Statistic,
  Image,
} from "antd";
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  CameraOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useDailyOverview } from "../api/hooks/useReports";
import type { DailyOverviewRecord } from "../api/types";

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  present: { label: "正常", color: "success" },
  normal: { label: "正常", color: "success" },
  late: { label: "遲到", color: "warning" },
  early_leave: { label: "早退", color: "orange" },
  insufficient_hours: { label: "工時不足", color: "orange" },
  absent: { label: "曠職", color: "error" },
  leave: { label: "請假", color: "processing" },
  not_clocked: { label: "未打卡", color: "default" },
};

const METHOD_LABEL: Record<string, string> = {
  gps: "GPS",
  wifi: "Wi-Fi",
  remote: "外勤",
};

export default function DailyOverviewPage() {
  const [date, setDate] = useState<string>(dayjs().format("YYYY-MM-DD"));
  const { data, isLoading } = useDailyOverview(date);

  const columns: ColumnsType<DailyOverviewRecord> = [
    { title: "員工編號", dataIndex: "empNo", width: 100 },
    { title: "姓名", dataIndex: "name", width: 100 },
    {
      title: "部門",
      dataIndex: "department",
      width: 120,
      render: (v) => v ?? "-",
    },
    {
      title: "班別",
      dataIndex: "shift",
      width: 180,
      render: (v) => v ?? "-",
      ellipsis: true,
    },
    {
      title: "上班打卡",
      dataIndex: "clockIn",
      width: 100,
      render: (v: string | null) =>
        v ? dayjs(v).format("HH:mm") : <span style={{ color: "#ccc" }}>-</span>,
    },
    {
      title: "下班打卡",
      dataIndex: "clockOut",
      width: 100,
      render: (v: string | null) =>
        v ? dayjs(v).format("HH:mm") : <span style={{ color: "#ccc" }}>-</span>,
    },
    {
      title: "打卡方式",
      dataIndex: "method",
      width: 90,
      render: (v: string | null) => (v ? (METHOD_LABEL[v] ?? v) : "-"),
    },
    {
      title: "外勤",
      dataIndex: "isRemote",
      width: 180,
      align: "center",
      render: (v: boolean, record: DailyOverviewRecord) => {
        if (!v) return null;
        const FALLBACK =
          "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNzIiIGhlaWdodD0iNzIiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjcyIiBoZWlnaHQ9IjcyIiBmaWxsPSIjZjVmNWY1IiByeD0iNiIvPjx0ZXh0IHg9IjM2IiB5PSIzMiIgZG9taW5hbnQtYmFzZWxpbmU9Im1pZGRsZSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZmlsbD0iI2JmYmZiZiIgZm9udC1zaXplPSIyMCI+8J+TuTwvdGV4dD48dGV4dCB4PSIzNiIgeT0iNTIiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZpbGw9IiNiZmJmYmYiIGZvbnQtc2l6ZT0iMTAiPuWkp+ecn+inhOi1tDwvdGV4dD48L3N2Zz4=";
        const photoCell = (url: string, label: string) => (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 10, color: "#8c8c8c", marginBottom: 2 }}>
              {label}
            </div>
            <Image
              src={url}
              width={60}
              height={60}
              style={{
                objectFit: "cover",
                borderRadius: 6,
                border: "1px solid #d9d9d9",
                display: "block",
                cursor: "pointer",
              }}
              preview={{
                mask: (
                  <span style={{ fontSize: 10 }}>
                    <CameraOutlined /> 查看
                  </span>
                ),
              }}
              fallback={FALLBACK}
            />
          </div>
        );
        return (
          <Space direction="vertical" size={4} align="center">
            <Tag color="blue" icon={<CameraOutlined />}>
              外勤
            </Tag>
            <Space size={6} align="start">
              {record.photoUrl ? photoCell(record.photoUrl, "上班") : null}
              {record.clockOutPhotoUrl
                ? photoCell(record.clockOutPhotoUrl, "下班")
                : null}
            </Space>
          </Space>
        );
      },
    },
    {
      title: "遲到(分)",
      dataIndex: "lateMinutes",
      width: 90,
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#fa8c16" }}>{v}</span> : "-",
    },
    {
      title: "狀態",
      dataIndex: "status",
      width: 90,
      render: (v: string) => {
        const cfg = STATUS_CONFIG[v] ?? { label: v, color: "default" };
        return <Tag color={cfg.color}>{cfg.label}</Tag>;
      },
    },
  ];

  const summary = data?.summary;

  return (
    <Card
      title="每日出勤總覽"
      style={{ margin: 24 }}
      extra={
        <DatePicker
          value={dayjs(date)}
          onChange={(d) => d && setDate(d.format("YYYY-MM-DD"))}
          allowClear={false}
        />
      }
    >
      {summary && (
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={4}>
            <Card size="small">
              <Statistic
                title="總人數"
                value={summary.total}
                prefix={<TeamOutlined />}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card size="small">
              <Statistic
                title="正常出勤"
                value={summary.present}
                valueStyle={{ color: "#52c41a" }}
                prefix={<CheckCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card size="small">
              <Statistic
                title="遲到"
                value={summary.late}
                valueStyle={{ color: "#fa8c16" }}
                prefix={<ClockCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card size="small">
              <Statistic
                title="請假"
                value={summary.leave}
                valueStyle={{ color: "#1677ff" }}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card size="small">
              <Statistic
                title="曠職 / 缺卡"
                value={summary.absent + summary.notClockedIn}
                valueStyle={{ color: "#ff4d4f" }}
                prefix={<CloseCircleOutlined />}
              />
            </Card>
          </Col>
          <Col span={4}>
            <Card size="small">
              <Statistic
                title="早退"
                value={summary.earlyLeave}
                valueStyle={{ color: "#fa541c" }}
              />
            </Card>
          </Col>
        </Row>
      )}

      <Space style={{ marginBottom: 8 }}>
        <span style={{ color: "#888" }}>
          {date} · 共 {data?.records.length ?? 0} 人
        </span>
      </Space>

      <Table
        rowKey="employeeId"
        columns={columns}
        dataSource={data?.records ?? []}
        loading={isLoading}
        pagination={false}
        size="small"
        scroll={{ x: 900 }}
        rowClassName={(r) => {
          if (r.status === "absent") return "row-danger";
          if (r.status === "late" || r.status === "early_leave")
            return "row-warning";
          return "";
        }}
      />
    </Card>
  );
}
