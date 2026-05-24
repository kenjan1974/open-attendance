import { useState } from "react";
import { Card, Row, Col, Statistic, DatePicker, Space, Spin, Tag } from "antd";
import {
  WarningOutlined,
  CheckCircleOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";
import { useAnomalyStats } from "../api/hooks/useAnomalies";

const { RangePicker } = DatePicker;

const TYPE_LABEL: Record<string, string> = {
  late: "遲到",
  early_leave: "早退",
  overtime: "加班",
  insufficient_hours: "工時不足",
  wifi_anomaly: "Wi-Fi 異常",
  missing_clock_out: "漏打卡",
};

const TYPE_COLORS: Record<string, string> = {
  late: "#fa8c16",
  early_leave: "#eb2f96",
  overtime: "#1890ff",
  insufficient_hours: "#722ed1",
  wifi_anomaly: "#13c2c2",
  missing_clock_out: "#f5222d",
};

const SEVERITY_COLORS: Record<string, string> = {
  warning: "#faad14",
  critical: "#f5222d",
};

export default function AnomalyStatsPage() {
  const [dateRange, setDateRange] = useState<[string, string] | undefined>();
  const { data, isLoading } = useAnomalyStats(dateRange?.[0], dateRange?.[1]);

  const barData = data
    ? Object.entries(data.byType).map(([type, stats]) => ({
        type: TYPE_LABEL[type] ?? type,
        待處理: stats.pending,
        已處理: stats.resolved,
      }))
    : [];

  const severityData =
    data?.bySeverity.map((s) => ({
      name: s.severity === "warning" ? "一般" : "嚴重",
      value: s.count,
      color: SEVERITY_COLORS[s.severity] ?? "#999",
    })) ?? [];

  const totalAll = (data?.totalPending ?? 0) + (data?.totalResolved ?? 0);

  return (
    <div style={{ padding: 24 }}>
      <Card
        title="異常統計"
        extra={
          <RangePicker
            value={
              dateRange ? [dayjs(dateRange[0]), dayjs(dateRange[1])] : undefined
            }
            onChange={(dates) => {
              if (dates?.[0] && dates?.[1]) {
                setDateRange([
                  dates[0].format("YYYY-MM-DD"),
                  dates[1].format("YYYY-MM-DD"),
                ]);
              } else {
                setDateRange(undefined);
              }
            }}
            allowClear
            placeholder={["開始日期", "結束日期"]}
          />
        }
      >
        <Spin spinning={isLoading}>
          {/* 總覽卡片 */}
          <Row gutter={16} style={{ marginBottom: 24 }}>
            <Col span={8}>
              <Card>
                <Statistic
                  title="異常總數"
                  value={totalAll}
                  prefix={<ExclamationCircleOutlined />}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="待處理"
                  value={data?.totalPending ?? 0}
                  valueStyle={{ color: "#fa8c16" }}
                  prefix={<WarningOutlined />}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="已處理"
                  value={data?.totalResolved ?? 0}
                  valueStyle={{ color: "#52c41a" }}
                  prefix={<CheckCircleOutlined />}
                />
              </Card>
            </Col>
          </Row>

          <Row gutter={24}>
            {/* 各類型異常長條圖 */}
            <Col span={16}>
              <Card title="異常類型分佈" size="small">
                {barData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={350}>
                    <BarChart data={barData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="type" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Legend />
                      <Bar
                        dataKey="待處理"
                        fill="#fa8c16"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="已處理"
                        fill="#52c41a"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div
                    style={{
                      height: 350,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#999",
                    }}
                  >
                    暫無資料
                  </div>
                )}
              </Card>
            </Col>

            {/* 嚴重程度圓餅圖 */}
            <Col span={8}>
              <Card title="嚴重程度分佈" size="small">
                {severityData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={350}>
                    <PieChart>
                      <Pie
                        data={severityData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        dataKey="value"
                        nameKey="name"
                        label={({ name, percent }) =>
                          `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                        }
                      >
                        {severityData.map((entry, index) => (
                          <Cell key={index} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div
                    style={{
                      height: 350,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "#999",
                    }}
                  >
                    暫無資料
                  </div>
                )}
              </Card>
            </Col>
          </Row>

          {/* 各類型明細卡片 */}
          {data && Object.keys(data.byType).length > 0 && (
            <Card title="各類型明細" size="small" style={{ marginTop: 24 }}>
              <Row gutter={[16, 16]}>
                {Object.entries(data.byType).map(([type, stats]) => (
                  <Col key={type} xs={12} sm={8} md={6}>
                    <Card size="small">
                      <Space direction="vertical" style={{ width: "100%" }}>
                        <Tag color={TYPE_COLORS[type] ?? "default"}>
                          {TYPE_LABEL[type] ?? type}
                        </Tag>
                        <div>
                          總計：<strong>{stats.total}</strong>
                        </div>
                        <div style={{ color: "#fa8c16" }}>
                          待處理：{stats.pending}
                        </div>
                        <div style={{ color: "#52c41a" }}>
                          已處理：{stats.resolved}
                        </div>
                      </Space>
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          )}
        </Spin>
      </Card>
    </div>
  );
}
