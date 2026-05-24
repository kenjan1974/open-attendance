import { useState } from "react";
import { Card, Table, Space, Select, DatePicker, Tooltip, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useCustomRangeReport } from "../api/hooks/useReports";
import { useDepartments } from "../api/hooks/useDepartments";
import type { MonthlyReportRecord } from "../api/types";

const { RangePicker } = DatePicker;

export default function CustomRangeReportPage() {
  const [dateRange, setDateRange] = useState<[string, string] | undefined>();
  const [departmentId, setDepartmentId] = useState<string | undefined>();

  const { data, isLoading } = useCustomRangeReport(
    dateRange?.[0],
    dateRange?.[1],
    departmentId,
  );
  const { data: deptData } = useDepartments();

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
      width: 100,
      align: "center",
    },
    {
      title: "實際出勤",
      dataIndex: "attendanceDays",
      width: 100,
      align: "center",
      render: (v: number, r) => {
        const rate =
          r.shouldWorkDays > 0 ? Math.round((v / r.shouldWorkDays) * 100) : 0;
        return (
          <Tooltip title={`出勤率 ${rate}%`}>
            <span style={rate < 80 ? { color: "#f5222d" } : undefined}>
              {v}
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "缺勤",
      dataIndex: "absentDays",
      width: 70,
      align: "center",
      render: (v: number) => (v > 0 ? <Tag color="error">{v}</Tag> : "-"),
    },
    {
      title: "遲到次",
      dataIndex: "lateTimes",
      width: 80,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#fa8c16" }}>{v}</span> : "-",
    },
    {
      title: "遲到(分)",
      dataIndex: "lateMinutes",
      width: 90,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#fa8c16" }}>{v}</span> : "-",
    },
    {
      title: "早退次",
      dataIndex: "earlyLeaveTimes",
      width: 80,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#eb2f96" }}>{v}</span> : "-",
    },
    {
      title: "早退(分)",
      dataIndex: "earlyLeaveMinutes",
      width: 90,
      align: "center",
      render: (v: number) =>
        v > 0 ? <span style={{ color: "#eb2f96" }}>{v}</span> : "-",
    },
    {
      title: "外勤天",
      dataIndex: "remoteDays",
      width: 80,
      align: "center",
      render: (v: number) => (v > 0 ? <Tag color="blue">{v}</Tag> : "-"),
    },
    {
      title: "加班(hr)",
      dataIndex: "overtimeHours",
      width: 90,
      align: "center",
      render: (v: number) => (v > 0 ? <Tag color="purple">{v}</Tag> : "-"),
    },
    {
      title: "誤餐費",
      dataIndex: "totalMealAllowance",
      width: 90,
      align: "center",
      render: (v: number) => (v > 0 ? `$${v}` : "-"),
    },
    {
      title: "請假(hr)",
      dataIndex: "leaveHours",
      width: 90,
      align: "center",
      render: (v: number, r) => {
        if (v <= 0) return "-";
        const detail = r.leaveBreakdown
          .map((lb) => `${lb.leaveType}: ${lb.hours}h`)
          .join("、");
        return (
          <Tooltip title={detail}>
            <span style={{ color: "#1890ff", cursor: "pointer" }}>{v}</span>
          </Tooltip>
        );
      },
    },
  ];

  const rangeLabel = dateRange
    ? `${dateRange[0]} ~ ${dateRange[1]}`
    : "請選擇日期範圍";

  return (
    <Card
      title="自訂區間報表"
      style={{ margin: 24 }}
      extra={
        <Space>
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
          <Select
            value={departmentId}
            onChange={setDepartmentId}
            allowClear
            placeholder="篩選部門"
            style={{ width: 150 }}
            options={(deptData ?? []).map((d) => ({
              value: d.id,
              label: d.name,
            }))}
          />
        </Space>
      }
    >
      {dateRange && (
        <div style={{ marginBottom: 16, color: "#666" }}>
          範圍：{rangeLabel}，工作天數：{data?.workDays ?? "-"} 天， 共{" "}
          {data?.records.length ?? 0} 位員工
        </div>
      )}
      <Table
        dataSource={data?.records ?? []}
        columns={columns}
        rowKey="employeeId"
        loading={isLoading}
        scroll={{ x: 1300 }}
        pagination={{ pageSize: 20 }}
        size="small"
      />
    </Card>
  );
}
