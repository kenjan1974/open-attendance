import { Card, Col, Progress, Row, Space, Spin, Statistic, Table, Tag, Typography } from "antd";
import {
  AlertOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAnnualStats, useDailyOverview, useMonthlyReport } from "../api/hooks/useReports";
import type { DailyOverviewRecord, MonthlyReportRecord } from "../api/types";

const { Text, Title } = Typography;

const STATUS_LABEL: Record<string, string> = {
  present: "正常",
  normal: "正常",
  late: "遲到",
  early_leave: "早退",
  insufficient_hours: "工時不足",
  absent: "曠職",
  leave: "請假",
  not_clocked: "未打卡",
  exempt: "免打卡",
};

const STATUS_COLOR: Record<string, string> = {
  present: "success",
  normal: "success",
  late: "warning",
  early_leave: "orange",
  insufficient_hours: "orange",
  absent: "error",
  leave: "processing",
  not_clocked: "default",
  exempt: "default",
};

function percent(value: number, total: number) {
  if (total <= 0) return 0;
  return Math.round((value / total) * 1000) / 10;
}

export default function DashboardPage() {
  const today = dayjs().format("YYYY-MM-DD");
  const year = dayjs().year();
  const month = dayjs().month() + 1;

  const daily = useDailyOverview(today);
  const monthly = useMonthlyReport(year, month);
  const annual = useAnnualStats(year);

  const summary = daily.data?.summary;
  const monthlyRecords = monthly.data?.records ?? [];
  const totalEmployees = summary?.total ?? 0;
  const attendanceRate = percent(summary?.present ?? 0, totalEmployees);
  const anomalyCount =
    (summary?.late ?? 0) +
    (summary?.earlyLeave ?? 0) +
    (summary?.absent ?? 0) +
    (summary?.notClockedIn ?? 0);
  const monthlyRemoteDays = monthlyRecords.reduce((sum, record) => sum + record.remoteDays, 0);
  const monthlyOvertimeHours = monthlyRecords.reduce((sum, record) => sum + record.overtimeHours, 0);

  const attentionRows = (daily.data?.records ?? [])
    .filter((record) => ["late", "early_leave", "absent", "not_clocked"].includes(record.status))
    .slice(0, 8);

  const departmentChartData =
    annual.data?.departmentStats.map((item) => ({
      department: item.department,
      attendanceRate: item.attendanceRate,
    })) ?? [];

  const attentionColumns: ColumnsType<DailyOverviewRecord> = [
    { title: "員工", dataIndex: "name", width: 110 },
    {
      title: "部門",
      dataIndex: "department",
      width: 120,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "狀態",
      dataIndex: "status",
      width: 90,
      render: (value: string) => <Tag color={STATUS_COLOR[value] ?? "default"}>{STATUS_LABEL[value] ?? value}</Tag>,
    },
    {
      title: "上班",
      dataIndex: "clockIn",
      width: 80,
      render: (value: string | null) => (value ? dayjs(value).format("HH:mm") : "-"),
    },
    {
      title: "下班",
      dataIndex: "clockOut",
      width: 80,
      render: (value: string | null) => (value ? dayjs(value).format("HH:mm") : "-"),
    },
  ];

  const overtimeColumns: ColumnsType<MonthlyReportRecord> = [
    { title: "員工", dataIndex: "name", width: 110 },
    {
      title: "部門",
      dataIndex: "department",
      width: 120,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "加班時數",
      dataIndex: "overtimeHours",
      width: 100,
      align: "right",
      render: (value: number) => `${value.toFixed(1)} h`,
    },
  ];

  const topOvertimeRows = [...monthlyRecords]
    .filter((record) => record.overtimeHours > 0)
    .sort((a, b) => b.overtimeHours - a.overtimeHours)
    .slice(0, 8);

  return (
    <div style={{ padding: 24 }}>
      <Space direction="vertical" size={20} style={{ width: "100%" }}>
        <div>
          <Title level={3} style={{ marginBottom: 4 }}>
            管理 Dashboard
          </Title>
          <Text type="secondary">{dayjs().format("YYYY/MM/DD HH:mm")} 更新</Text>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} xl={6}>
            <Card size="small">
              <Statistic title="今日出勤率" value={attendanceRate} precision={1} suffix="%" prefix={<CheckCircleOutlined />} />
              <Progress percent={attendanceRate} showInfo={false} strokeColor="#52c41a" />
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card size="small">
              <Statistic title="在職人數" value={totalEmployees} prefix={<TeamOutlined />} />
              <Text type="secondary">含免打卡與請假人員</Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card size="small">
              <Statistic title="今日需關注" value={anomalyCount} prefix={<AlertOutlined />} valueStyle={{ color: anomalyCount > 0 ? "#fa8c16" : "#52c41a" }} />
              <Text type="secondary">遲到、早退、曠職、未打卡</Text>
            </Card>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <Card size="small">
              <Statistic title="本月加班" value={Math.round(monthlyOvertimeHours * 10) / 10} suffix="h" prefix={<ThunderboltOutlined />} />
              <Text type="secondary">外勤 {monthlyRemoteDays} 天</Text>
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={14}>
            <Card title="部門年度出勤率" extra={<CalendarOutlined />}>
              <Spin spinning={annual.isLoading}>
                <div style={{ height: 300 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={departmentChartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="department" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip formatter={(value) => [`${value}%`, "出勤率"]} />
                      <Bar dataKey="attendanceRate" fill="#1677ff" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Spin>
            </Card>
          </Col>
          <Col xs={24} xl={10}>
            <Card title="今日需關注名單" extra={<ClockCircleOutlined />}>
              <Table
                rowKey="employeeId"
                size="small"
                loading={daily.isLoading}
                columns={attentionColumns}
                dataSource={attentionRows}
                pagination={false}
                locale={{ emptyText: "目前沒有需關注紀錄" }}
              />
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={12}>
            <Card title="本月加班排行">
              <Table
                rowKey="employeeId"
                size="small"
                loading={monthly.isLoading}
                columns={overtimeColumns}
                dataSource={topOvertimeRows}
                pagination={false}
                locale={{ emptyText: "本月尚無加班紀錄" }}
              />
            </Card>
          </Col>
          <Col xs={24} xl={12}>
            <Card title="本月差勤摘要">
              <Row gutter={[16, 16]}>
                <Col span={12}>
                  <Statistic title="工作天數" value={monthly.data?.workDays ?? 0} suffix="天" />
                </Col>
                <Col span={12}>
                  <Statistic title="請假時數" value={monthlyRecords.reduce((sum, record) => sum + record.leaveHours, 0)} suffix="h" />
                </Col>
                <Col span={12}>
                  <Statistic title="遲到次數" value={monthlyRecords.reduce((sum, record) => sum + record.lateTimes, 0)} />
                </Col>
                <Col span={12}>
                  <Statistic title="早退次數" value={monthlyRecords.reduce((sum, record) => sum + record.earlyLeaveTimes, 0)} />
                </Col>
              </Row>
            </Card>
          </Col>
        </Row>
      </Space>
    </div>
  );
}
