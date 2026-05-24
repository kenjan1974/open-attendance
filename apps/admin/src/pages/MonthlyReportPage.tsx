import { useState } from "react";
import {
  Card,
  Table,
  Space,
  Button,
  Select,
  message,
  Tooltip,
  Tag,
} from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useMonthlyReport,
  downloadMonthlyExport,
} from "../api/hooks/useReports";
import { useDepartments } from "../api/hooks/useDepartments";
import type { MonthlyReportRecord } from "../api/types";

const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function MonthlyReportPage() {
  const now = dayjs();
  const [year, setYear] = useState(now.year());
  const [month, setMonth] = useState(now.month() + 1);
  const [departmentId, setDepartmentId] = useState<string | undefined>();
  const [exporting, setExporting] = useState(false);

  const { data, isLoading } = useMonthlyReport(year, month, departmentId);
  const { data: deptData } = useDepartments();

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadMonthlyExport(year, month);
    } catch {
      message.error("匯出失敗，請稍後再試");
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnsType<MonthlyReportRecord> = [
    { title: "員工編號", dataIndex: "empNo", width: 100, fixed: "left" },
    { title: "姓名", dataIndex: "name", width: 90, fixed: "left" },
    {
      title: "部門",
      dataIndex: "department",
      width: 110,
      render: (v) => v ?? "-",
    },
    {
      title: "應出勤天",
      dataIndex: "shouldWorkDays",
      width: 90,
      align: "center",
    },
    {
      title: "實出勤天",
      dataIndex: "attendanceDays",
      width: 90,
      align: "center",
      render: (v: number, r) =>
        v < r.shouldWorkDays ? (
          <span style={{ color: "#ff4d4f" }}>{v}</span>
        ) : (
          v
        ),
    },
    {
      title: "缺勤天",
      dataIndex: "absentDays",
      width: 80,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#ff4d4f" }}>{v}</span> : "-",
    },
    {
      title: "遲到",
      width: 110,
      align: "center",
      render: (_: unknown, r: MonthlyReportRecord) =>
        r.lateTimes > 0 ? (
          <Tooltip title={`共 ${r.lateMinutes} 分鐘`}>
            <Tag color={r.lateTimes >= 3 ? "error" : "warning"}>
              {r.lateTimes} 次
            </Tag>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "早退",
      width: 110,
      align: "center",
      render: (_: unknown, r: MonthlyReportRecord) =>
        r.earlyLeaveTimes > 0 ? (
          <Tooltip title={`共 ${r.earlyLeaveMinutes} 分鐘`}>
            <Tag color="orange">{r.earlyLeaveTimes} 次</Tag>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "外勤天",
      dataIndex: "remoteDays",
      width: 80,
      align: "center",
      render: (v: number) => (v > 0 ? v : "-"),
    },
    {
      title: "加班(時)",
      dataIndex: "overtimeHours",
      width: 90,
      align: "center",
      render: (v: number) =>
        v > 0 ? (
          <span style={{ color: v >= 20 ? "#fa8c16" : undefined }}>{v}</span>
        ) : (
          "-"
        ),
    },
    {
      title: "誤餐費",
      dataIndex: "totalMealAllowance",
      width: 90,
      align: "center",
      render: (v: number) => (v > 0 ? `$${v}` : "-"),
    },
    {
      title: "請假(時)",
      dataIndex: "leaveHours",
      width: 90,
      align: "center",
      render: (v: number, r) =>
        v > 0 ? (
          <Tooltip
            title={r.leaveBreakdown
              .map((b) => `${b.leaveType}: ${b.hours}h`)
              .join("、")}
          >
            <span style={{ color: "#1677ff" }}>{v}</span>
          </Tooltip>
        ) : (
          "-"
        ),
    },
  ];

  return (
    <Card
      title="月出勤報表"
      style={{ margin: 24 }}
      extra={
        <Space>
          <Select
            value={year}
            onChange={setYear}
            style={{ width: 90 }}
            options={YEARS.map((y) => ({ value: y, label: `${y} 年` }))}
          />
          <Select
            value={month}
            onChange={setMonth}
            style={{ width: 80 }}
            options={MONTHS.map((m) => ({ value: m, label: `${m} 月` }))}
          />
          <Select
            allowClear
            placeholder="全部部門"
            style={{ width: 130 }}
            value={departmentId}
            onChange={setDepartmentId}
            options={(deptData ?? []).map((d) => ({
              value: d.id,
              label: d.name,
            }))}
          />
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            loading={exporting}
            onClick={handleExport}
          >
            匯出 Excel
          </Button>
        </Space>
      }
    >
      <Space style={{ marginBottom: 8 }}>
        <span style={{ color: "#888" }}>
          {year} 年 {month} 月 · 應出勤 {data?.workDays ?? "-"} 天 · 共{" "}
          {data?.records.length ?? 0} 人
        </span>
      </Space>

      <Table
        rowKey="employeeId"
        columns={columns}
        dataSource={data?.records ?? []}
        loading={isLoading}
        pagination={false}
        size="small"
        scroll={{ x: 1100 }}
      />
    </Card>
  );
}
