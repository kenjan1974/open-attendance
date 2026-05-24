import { useState } from "react";
import { Card, Table, Tag, Select, Space } from "antd";
import type { ColumnsType } from "antd/es/table";
import { useOvertimeRequests } from "../api/hooks/useOvertimeRequests";
import type { OvertimeRequest } from "../api/types";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "待審核", color: "processing" },
  approved: { label: "已核准", color: "success" },
  rejected: { label: "已駁回", color: "error" },
  cancelled: { label: "已撤銷", color: "default" },
};

const TYPE_LABEL: Record<string, string> = {
  weekday: "平日",
  weekend: "假日",
  holiday: "國定假日",
  typhoon: "颱風",
};

export default function OvertimeRequestsPage() {
  const [filters, setFilters] = useState<{ status?: string; page: number }>({
    page: 1,
  });
  const { data, isLoading } = useOvertimeRequests({ ...filters, limit: 20 });

  const columns: ColumnsType<OvertimeRequest> = [
    { title: "員工", dataIndex: ["employee", "name"], width: 100 },
    { title: "日期", dataIndex: "date", width: 120 },
    {
      title: "類型",
      dataIndex: "overtimeType",
      width: 100,
      render: (t: string) => <Tag>{TYPE_LABEL[t] ?? t}</Tag>,
    },
    {
      title: "時段",
      width: 140,
      render: (_: unknown, r: OvertimeRequest) => `${r.startTime}~${r.endTime}`,
    },
    { title: "時數", dataIndex: "hours", width: 70 },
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
    <Card title="加班紀錄" style={{ margin: 24 }}>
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
