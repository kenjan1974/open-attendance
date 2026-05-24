import { useState } from "react";
import { Card, Table, Button, Space, Progress, Typography } from "antd";
import { LeftOutlined, RightOutlined } from "@ant-design/icons";
import { useMyLeaveBalances } from "../../api/hooks/useLeaveBalances";
import type { LeaveBalance } from "../../api/types";

const { Text } = Typography;

export default function MyLeaveBalancesPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, isLoading } = useMyLeaveBalances(year);

  const columns = [
    {
      title: "假別",
      dataIndex: ["leaveType", "name"],
      key: "leaveType",
      render: (v: string, r: LeaveBalance) => v || r.leaveTypeId,
    },
    {
      title: "核給天數",
      dataIndex: "totalDays",
      key: "totalDays",
      render: (v: number) => `${v} 天`,
    },
    {
      title: "已用天數",
      dataIndex: "usedDays",
      key: "usedDays",
      render: (v: number) => `${v} 天`,
    },
    {
      title: "剩餘天數",
      dataIndex: "remainingDays",
      key: "remainingDays",
      render: (v: number) => (
        <Text strong style={{ color: v > 0 ? "#52c41a" : "#ff4d4f" }}>
          {v} 天
        </Text>
      ),
    },
    {
      title: "使用進度",
      key: "progress",
      render: (_: unknown, r: LeaveBalance) => {
        const pct =
          r.totalDays > 0 ? Math.round((r.usedDays / r.totalDays) * 100) : 0;
        return (
          <Progress
            percent={pct}
            size="small"
            status={pct >= 100 ? "exception" : "active"}
          />
        );
      },
    },
  ];

  return (
    <Card
      title={
        <Space>
          <Button
            icon={<LeftOutlined />}
            size="small"
            onClick={() => setYear((y) => y - 1)}
          />
          <Text strong style={{ fontSize: 16 }}>
            {year} 年假期餘額
          </Text>
          <Button
            icon={<RightOutlined />}
            size="small"
            onClick={() => setYear((y) => y + 1)}
          />
        </Space>
      }
    >
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data || []}
        loading={isLoading}
        pagination={false}
      />
    </Card>
  );
}
