import { useState } from "react";
import {
  Card,
  Row,
  Col,
  Statistic,
  Select,
  Table,
  Spin,
  Progress,
  Tag,
} from "antd";
import {
  CalendarOutlined,
  TeamOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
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
import { useAnnualStats } from "../api/hooks/useReports";
import type {
  AnnualLeaveDetail,
  DepartmentStat,
  LeaveTypeStat,
} from "../api/types";

const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - i);

const DEPT_COLORS = [
  "#1890ff",
  "#52c41a",
  "#fa8c16",
  "#722ed1",
  "#eb2f96",
  "#13c2c2",
  "#f5222d",
  "#faad14",
  "#2f54eb",
  "#a0d911",
];

export default function AnnualStatsPage() {
  const [year, setYear] = useState(dayjs().year());
  const { data, isLoading } = useAnnualStats(year);

  // 特休員工明細表格欄位
  const leaveColumns: ColumnsType<AnnualLeaveDetail> = [
    { title: "員工編號", dataIndex: "empNo", width: 100 },
    { title: "姓名", dataIndex: "name", width: 90 },
    {
      title: "總天數",
      dataIndex: "totalDays",
      width: 90,
      align: "center",
    },
    {
      title: "已使用",
      dataIndex: "usedDays",
      width: 90,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#1890ff" }}>{v}</span> : "0",
    },
    {
      title: "剩餘",
      dataIndex: "remainingDays",
      width: 90,
      align: "center",
      render: (v: number) =>
        v <= 2 ? (
          <span style={{ color: "#f5222d", fontWeight: "bold" }}>{v}</span>
        ) : (
          v
        ),
    },
    {
      title: "使用率",
      dataIndex: "usageRate",
      width: 120,
      render: (v: number) => (
        <Progress
          percent={v}
          size="small"
          status={v >= 80 ? "success" : v >= 50 ? "normal" : "exception"}
        />
      ),
    },
  ];

  // 部門出勤表格欄位
  const deptColumns: ColumnsType<DepartmentStat> = [
    { title: "部門", dataIndex: "department", width: 120 },
    { title: "人數", dataIndex: "employeeCount", width: 80, align: "center" },
    {
      title: "應出勤",
      dataIndex: "shouldAttend",
      width: 100,
      align: "center",
    },
    {
      title: "實際出勤",
      dataIndex: "actualAttend",
      width: 100,
      align: "center",
    },
    {
      title: "出勤率",
      dataIndex: "attendanceRate",
      width: 120,
      render: (v: number) => (
        <Tag color={v >= 95 ? "success" : v >= 85 ? "processing" : "error"}>
          {v}%
        </Tag>
      ),
    },
  ];

  // 假別統計表格欄位
  const leaveTypeColumns: ColumnsType<LeaveTypeStat> = [
    { title: "假別", dataIndex: "leaveType", width: 100 },
    { title: "配額(天)", dataIndex: "totalDays", width: 100, align: "center" },
    { title: "已使用(天)", dataIndex: "usedDays", width: 100, align: "center" },
    {
      title: "使用率",
      dataIndex: "usageRate",
      width: 120,
      render: (v: number) => <Progress percent={v} size="small" />,
    },
  ];

  // 部門出勤率圓餅圖資料
  const deptPieData =
    data?.departmentStats.map((d) => ({
      name: d.department,
      value: d.actualAttend,
    })) ?? [];

  // 部門出勤率長條圖資料
  const deptBarData =
    data?.departmentStats.map((d) => ({
      department: d.department,
      出勤率: d.attendanceRate,
    })) ?? [];

  return (
    <div style={{ padding: 24 }}>
      <Card
        title={`${year} 年度統計`}
        extra={
          <Select
            value={year}
            onChange={setYear}
            style={{ width: 120 }}
            options={YEARS.map((y) => ({ value: y, label: `${y} 年` }))}
          />
        }
      >
        <Spin spinning={isLoading}>
          {/* 總覽指標 */}
          <Row gutter={16} style={{ marginBottom: 24 }}>
            <Col span={8}>
              <Card>
                <Statistic
                  title="年度工作天數"
                  value={data?.totalWorkDays ?? 0}
                  prefix={<CalendarOutlined />}
                  suffix="天"
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="特休使用率"
                  value={data?.annualLeave.usageRate ?? 0}
                  prefix={<CheckCircleOutlined />}
                  suffix="%"
                  valueStyle={{
                    color:
                      (data?.annualLeave.usageRate ?? 0) >= 70
                        ? "#52c41a"
                        : "#fa8c16",
                  }}
                />
              </Card>
            </Col>
            <Col span={8}>
              <Card>
                <Statistic
                  title="在職部門數"
                  value={data?.departmentStats.length ?? 0}
                  prefix={<TeamOutlined />}
                />
              </Card>
            </Col>
          </Row>

          {/* 部門出勤 - 圖表 */}
          <Row gutter={24} style={{ marginBottom: 24 }}>
            <Col span={14}>
              <Card title="各部門出勤率" size="small">
                {deptBarData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={deptBarData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="department" />
                      <YAxis domain={[0, 100]} unit="%" />
                      <Tooltip formatter={(v) => `${v}%`} />
                      <Bar
                        dataKey="出勤率"
                        fill="#1890ff"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty />
                )}
              </Card>
            </Col>
            <Col span={10}>
              <Card title="各部門出勤人次佔比" size="small">
                {deptPieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={deptPieData}
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        dataKey="value"
                        nameKey="name"
                        label={({ name, percent }) =>
                          `${name} ${((percent ?? 0) * 100).toFixed(0)}%`
                        }
                      >
                        {deptPieData.map((_, index) => (
                          <Cell
                            key={index}
                            fill={DEPT_COLORS[index % DEPT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty />
                )}
              </Card>
            </Col>
          </Row>

          {/* 部門出勤明細表格 */}
          <Card title="部門出勤明細" size="small" style={{ marginBottom: 24 }}>
            <Table
              dataSource={data?.departmentStats ?? []}
              columns={deptColumns}
              rowKey="department"
              pagination={false}
              size="small"
            />
          </Card>

          {/* 假別使用統計 */}
          <Card
            title="各假別使用統計"
            size="small"
            style={{ marginBottom: 24 }}
          >
            <Table
              dataSource={data?.leaveTypeStats ?? []}
              columns={leaveTypeColumns}
              rowKey="leaveType"
              pagination={false}
              size="small"
            />
          </Card>

          {/* 特休明細 */}
          <Card title="特休使用明細" size="small">
            <Table
              dataSource={data?.annualLeave.details ?? []}
              columns={leaveColumns}
              rowKey="employeeId"
              pagination={{ pageSize: 15 }}
              size="small"
            />
          </Card>
        </Spin>
      </Card>
    </div>
  );
}

function Empty() {
  return (
    <div
      style={{
        height: 300,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#999",
      }}
    >
      暫無資料
    </div>
  );
}
