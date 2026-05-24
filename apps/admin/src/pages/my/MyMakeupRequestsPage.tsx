import { useState } from "react";
import { Card, Table, Tag, Button, Space, Select, Modal, message } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import {
  useMakeupRequests,
  useCancelMakeupRequest,
} from "../../api/hooks/useMakeupRequests";
import { useNavigate } from "react-router-dom";
import type { MakeupRequest } from "../../api/types";
import dayjs from "dayjs";

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: "待審核", color: "orange" },
  approved: { label: "已核准", color: "green" },
  rejected: { label: "已駁回", color: "red" },
  cancelled: { label: "已取消", color: "default" },
};

const TYPE_MAP: Record<string, string> = {
  clock_in: "補上班卡",
  clock_out: "補下班卡",
};

export default function MyMakeupRequestsPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string | undefined>();
  const [page, setPage] = useState(1);
  const { data, isLoading } = useMakeupRequests({ status, page, limit: 10 });
  const cancelMutation = useCancelMakeupRequest();

  const handleCancel = (id: string) => {
    Modal.confirm({
      title: "確認撤銷",
      content: "確定要撤銷此筆補卡申請嗎？",
      okText: "確定撤銷",
      cancelText: "取消",
      okButtonProps: { danger: true },
      onOk: () =>
        cancelMutation.mutateAsync(id).then(() => message.success("已撤銷")),
    });
  };

  const columns = [
    {
      title: "補卡類型",
      dataIndex: "type",
      key: "type",
      render: (v: string) => TYPE_MAP[v] || v,
    },
    {
      title: "日期",
      dataIndex: "date",
      key: "date",
      render: (v: string) => dayjs(v).format("YYYY-MM-DD"),
    },
    {
      title: "補卡時間",
      dataIndex: "makeupTime",
      key: "makeupTime",
    },
    {
      title: "原因",
      dataIndex: "reason",
      key: "reason",
      ellipsis: true,
    },
    {
      title: "狀態",
      dataIndex: "overallStatus",
      key: "status",
      render: (v: string) => {
        const s = STATUS_MAP[v];
        return s ? <Tag color={s.color}>{s.label}</Tag> : v;
      },
    },
    {
      title: "申請時間",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (v: string) => dayjs(v).format("YYYY-MM-DD HH:mm"),
    },
    {
      title: "操作",
      key: "action",
      render: (_: unknown, record: MakeupRequest) =>
        record.overallStatus === "pending" ? (
          <Button size="small" danger onClick={() => handleCancel(record.id)}>
            撤銷
          </Button>
        ) : null,
    },
  ];

  return (
    <Card
      title="我的補卡申請"
      extra={
        <Space>
          <Select
            placeholder="篩選狀態"
            allowClear
            style={{ width: 140 }}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { value: "pending", label: "待審核" },
              { value: "approved", label: "已核准" },
              { value: "rejected", label: "已駁回" },
              { value: "cancelled", label: "已取消" },
            ]}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate("/my/makeup-requests/new")}
          >
            新增補卡
          </Button>
        </Space>
      }
    >
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data?.data || []}
        loading={isLoading}
        pagination={{
          current: page,
          pageSize: 10,
          total: data?.meta?.total || 0,
          onChange: setPage,
          showTotal: (t) => `共 ${t} 筆`,
        }}
      />
    </Card>
  );
}
