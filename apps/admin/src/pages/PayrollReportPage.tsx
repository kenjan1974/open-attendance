import { useState } from "react";
import { Card, Table, Space, Button, Select, message, Tooltip } from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  usePayrollReport,
  downloadPayrollExport,
} from "../api/hooks/useReports";
import type { PayrollRecord } from "../api/types";

const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function PayrollReportPage() {
  const now = dayjs();
  const [year, setYear] = useState(now.year());
  const [month, setMonth] = useState(now.month() + 1);
  const [exporting, setExporting] = useState(false);

  const { data, isLoading } = usePayrollReport(year, month);

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadPayrollExport(year, month);
    } catch {
      message.error("匯出失敗，請稍後再試");
    } finally {
      setExporting(false);
    }
  };

  const nt = (v: number) =>
    v > 0
      ? `$${v.toLocaleString()}`
      : v < 0
        ? `-$${Math.abs(v).toLocaleString()}`
        : "-";

  const columns: ColumnsType<PayrollRecord> = [
    { title: "員工編號", dataIndex: "empNo", width: 100, fixed: "left" },
    { title: "姓名", dataIndex: "name", width: 90, fixed: "left" },
    {
      title: "部門",
      dataIndex: "department",
      width: 110,
      render: (v) => v ?? "-",
    },
    {
      title: "月薪",
      dataIndex: "monthlySalary",
      width: 110,
      align: "right",
      render: (v: number) => nt(v),
    },
    {
      title: "時薪",
      dataIndex: "hourlyRate",
      width: 90,
      align: "right",
      render: (v: number) => nt(v),
    },
    {
      title: "應出勤天",
      dataIndex: "shouldWorkDays",
      width: 90,
      align: "center",
    },
    {
      title: "實出勤天",
      dataIndex: "actualWorkDays",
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
      title: "遲到基數",
      dataIndex: "lateDeductionUnits",
      width: 90,
      align: "center",
      render: (v: number) =>
        v > 0 ? (
          <Tooltip title="每 30 分鐘計 1 單位">
            <span style={{ color: "#fa8c16" }}>{v}</span>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "早退基數",
      dataIndex: "earlyLeaveDeductionUnits",
      width: 90,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#fa8c16" }}>{v}</span> : "-",
    },
    {
      title: "遲到/早退扣薪",
      width: 120,
      align: "right",
      render: (_: unknown, r: PayrollRecord) =>
        nt(r.lateDeduction + r.earlyLeaveDeduction),
    },
    {
      title: "無薪假(時)",
      dataIndex: "unpaidLeaveHours",
      width: 100,
      align: "center",
      render: (v: number) =>
        v > 0 ? (
          <span style={{ color: "#ff4d4f", fontWeight: 600 }}>{v}</span>
        ) : (
          "-"
        ),
    },
    {
      title: "半薪假(時)",
      dataIndex: "halfPayLeaveHours",
      width: 100,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#fa8c16" }}>{v}</span> : "-",
    },
    {
      title: "請假扣薪",
      width: 110,
      align: "right",
      render: (_: unknown, r: PayrollRecord) =>
        nt(r.unpaidLeaveDeduction + r.halfPayLeaveDeduction),
    },
    {
      title: "平日加班",
      dataIndex: "weekdayOvertimeHours",
      width: 90,
      align: "center",
      render: (v: number) => (v > 0 ? `${v}h` : "-"),
    },
    {
      title: "假日加班",
      dataIndex: "weekendOvertimeHours",
      width: 90,
      align: "center",
      render: (v: number) => (v > 0 ? `${v}h` : "-"),
    },
    {
      title: "國定加班",
      dataIndex: "holidayOvertimeHours",
      width: 90,
      align: "center",
      render: (v: number) => (v > 0 ? `${v}h` : "-"),
    },
    {
      title: "加班費",
      dataIndex: "overtimePay",
      width: 110,
      align: "right",
      render: (v: number) => nt(v),
    },
    {
      title: "誤餐費",
      dataIndex: "totalMealAllowance",
      width: 90,
      align: "right",
      render: (v: number) => nt(v),
    },
    {
      title: "實發薪資試算",
      dataIndex: "estimatedNetSalary",
      width: 130,
      align: "right",
      fixed: "right",
      render: (v: number) =>
        v > 0 ? (
          <span style={{ color: "#1677ff", fontWeight: 600 }}>{nt(v)}</span>
        ) : (
          "-"
        ),
    },
    {
      title: "備註",
      dataIndex: "remark",
      width: 120,
      fixed: "right",
      render: (v: string) => v || "-",
    },
  ];

  return (
    <Card
      title="薪資輔助報表"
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
        scroll={{ x: 1800 }}
      />
    </Card>
  );
}
