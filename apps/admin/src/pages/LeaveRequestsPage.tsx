import { useState } from "react";
import { Card, Table, Tag, Select, Space } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useLeaveRequests } from "../api/hooks/useLeaveRequests";
import type { LeaveRequest } from "../api/types";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "待審核", color: "processing" },
  approved: { label: "已核准", color: "success" },
  rejected: { label: "已駁回", color: "error" },
  cancelled: { label: "已撤銷", color: "default" },
};

export default function LeaveRequestsPage() {
  const [filters, setFilters] = useState<{ status?: string; page: number }>({
    page: 1,
  });
  const { data, isLoading } = useLeaveRequests({ ...filters, limit: 20 });

  const columns: ColumnsType<LeaveRequest> = [
    { title: "員工", dataIndex: ["employee", "name"], width: 100 },
    { title: "假別", dataIndex: ["leaveType", "name"], width: 100 },
    { title: "起始日期", dataIndex: "startDate", width: 120 },
    { title: "結束日期", dataIndex: "endDate", width: 120 },
    {
      title: "時數",
      dataIndex: "hours",
      width: 90,
      render: (h: number) => `${h} 小時`,
    },
    { title: "原因", dataIndex: "reason", ellipsis: true, width: 200 },
    {
      title: "狀態",
      dataIndex: "overallStatus",
      width: 100,
      render: (s: string) => (
        <Tag color={STATUS_MAP[s]?.color}>{STATUS_MAP[s]?.label ?? s}</Tag>
      ),
    },
    {
      title: "申請時間",
      dataIndex: "createdAt",
      width: 170,
      render: (t: string) => new Date(t).toLocaleString("zh-TW"),
    },
  ];

  return (
    <Card title="請假紀錄" style={{ margin: 24 }}>
      <Space style={{ marginBottom: 16 }}>
        <Select
          allowClear
          placeholder="狀態篩選"
          style={{ width: 140 }}
          value={filters.status}
          onChange={(v) => setFilters({ ...filters, status: v, page: 1 })}
          options={Object.entries(STATUS_MAP).map(([k, v]) => ({
            value: k,
            label: v.label,
          }))}
        />
      </Space>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data?.data ?? []}
        loading={isLoading}
        scroll={{ x: "max-content" }}
        pagination={{
          current: filters.page,
          pageSize: 20,
          total: data?.meta?.total ?? 0,
          onChange: (page) => setFilters({ ...filters, page }),
        }}
      />
    </Card>
  );
}
