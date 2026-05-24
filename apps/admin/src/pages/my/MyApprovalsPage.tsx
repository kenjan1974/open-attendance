import { useState } from "react";
import {
  Card,
  Table,
  Tag,
  Tabs,
  Button,
  Space,
  Modal,
  Input,
  Select,
  message,
} from "antd";
import { CheckOutlined, CloseOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import {
  usePendingApprovals,
  useApprovalHistory,
  useApprovalHistoryApplicants,
} from "../../api/hooks/useApprovals";
import type { ApprovalHistoryParams } from "../../api/hooks/useApprovals";
import {
  useApproveLeaveRequest,
  useRejectLeaveRequest,
} from "../../api/hooks/useLeaveRequests";
import {
  useApproveOvertimeRequest,
  useRejectOvertimeRequest,
} from "../../api/hooks/useOvertimeRequests";
import {
  useApproveMakeupRequest,
  useRejectMakeupRequest,
} from "../../api/hooks/useMakeupRequests";
import type { PendingApprovalItem, ApprovalHistoryItem } from "../../api/types";
import ApprovalDetailPanel from "../../components/ApprovalDetailPanel";
import {
  REQUEST_TYPE_LABEL,
  REQUEST_TYPE_COLOR,
} from "../../components/approvalDetailShared";

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [0, 1, 2, 3].map((offset) => ({
  value: CURRENT_YEAR - offset,
  label: `${CURRENT_YEAR - offset} 年`,
}));

export default function MyApprovalsPage() {
  const [historyParams, setHistoryParams] = useState<ApprovalHistoryParams>({
    year: CURRENT_YEAR,
    page: 1,
    limit: 20,
  });

  const { data: pending, isLoading: loadingPending } = usePendingApprovals();
  const { data: historyResult, isLoading: loadingHistory } =
    useApprovalHistory(historyParams);
  const { data: applicants } = useApprovalHistoryApplicants({
    year: historyParams.year,
    requestType: historyParams.requestType,
  });

  const [noteModal, setNoteModal] = useState<{
    visible: boolean;
    action: "approve" | "reject";
    item: PendingApprovalItem | null;
  }>({ visible: false, action: "approve", item: null });
  const [note, setNote] = useState("");

  const approveLeave = useApproveLeaveRequest();
  const rejectLeave = useRejectLeaveRequest();
  const approveOvertime = useApproveOvertimeRequest();
  const rejectOvertime = useRejectOvertimeRequest();
  const approveMakeup = useApproveMakeupRequest();
  const rejectMakeup = useRejectMakeupRequest();

  const handleAction = async () => {
    const item = noteModal.item;
    if (!item) return;

    try {
      const payload = { id: item.id, note: note || undefined };
      if (noteModal.action === "approve") {
        if (item.requestType === "leave")
          await approveLeave.mutateAsync(payload);
        else if (item.requestType === "overtime")
          await approveOvertime.mutateAsync(payload);
        else await approveMakeup.mutateAsync(payload);
        message.success("已核准");
      } else {
        if (item.requestType === "leave")
          await rejectLeave.mutateAsync(payload);
        else if (item.requestType === "overtime")
          await rejectOvertime.mutateAsync(payload);
        else await rejectMakeup.mutateAsync(payload);
        message.success("已駁回");
      }
    } catch {
      message.error("操作失敗");
    }
    setNoteModal({ visible: false, action: "approve", item: null });
    setNote("");
  };

  const updateHistoryFilter = (patch: Partial<ApprovalHistoryParams>) => {
    setHistoryParams((p) => ({ ...p, ...patch, page: 1 }));
  };

  const columns: ColumnsType<PendingApprovalItem> = [
    {
      title: "類型",
      dataIndex: "requestType",
      width: 80,
      render: (t: string) => (
        <Tag color={REQUEST_TYPE_COLOR[t]}>{REQUEST_TYPE_LABEL[t]}</Tag>
      ),
    },
    { title: "申請人", dataIndex: "employeeName", width: 100 },
    {
      title: "步驟",
      dataIndex: "currentStep",
      width: 60,
      render: (s: number) => `第 ${s} 步`,
    },
    { title: "摘要", dataIndex: "summary", ellipsis: true },
    {
      title: "申請時間",
      dataIndex: "createdAt",
      width: 170,
      render: (t: string) => new Date(t).toLocaleString("zh-TW"),
    },
    {
      title: "操作",
      width: 160,
      render: (_: unknown, record: PendingApprovalItem) => (
        <Space>
          <Button
            type="primary"
            size="small"
            icon={<CheckOutlined />}
            onClick={() =>
              setNoteModal({ visible: true, action: "approve", item: record })
            }
          >
            核准
          </Button>
          <Button
            danger
            size="small"
            icon={<CloseOutlined />}
            onClick={() =>
              setNoteModal({ visible: true, action: "reject", item: record })
            }
          >
            駁回
          </Button>
        </Space>
      ),
    },
  ];

  const historyColumns: ColumnsType<ApprovalHistoryItem> = [
    {
      title: "類型",
      dataIndex: "requestType",
      width: 80,
      render: (t: string) => (
        <Tag color={REQUEST_TYPE_COLOR[t]}>{REQUEST_TYPE_LABEL[t]}</Tag>
      ),
    },
    { title: "申請人", dataIndex: "employeeName", width: 100 },
    { title: "摘要", dataIndex: "summary", ellipsis: true },
    {
      title: "申請時間",
      dataIndex: "createdAt",
      width: 170,
      render: (t: string) => new Date(t).toLocaleString("zh-TW"),
    },
    {
      title: "簽核時間",
      dataIndex: "actedAt",
      width: 170,
      render: (t: string) => new Date(t).toLocaleString("zh-TW"),
    },
    {
      title: "結果",
      dataIndex: "approvalStatus",
      width: 70,
      render: (s: string) =>
        s === "approved" ? (
          <Tag color="success">核准</Tag>
        ) : (
          <Tag color="error">駁回</Tag>
        ),
    },
  ];

  return (
    <>
      <Card title="我的簽核" style={{ margin: 24 }}>
        <Tabs
          items={[
            {
              key: "pending",
              label: `待簽核 (${pending?.length ?? 0})`,
              children: (
                <Table
                  rowKey="id"
                  columns={columns}
                  dataSource={pending ?? []}
                  loading={loadingPending}
                  pagination={false}
                  scroll={{ x: "max-content" }}
                  locale={{ emptyText: "目前沒有待簽核的申請" }}
                />
              ),
            },
            {
              key: "history",
              label: "已簽核",
              children: (
                <>
                  <Space style={{ marginBottom: 12 }} wrap>
                    <Select
                      style={{ width: 110 }}
                      value={historyParams.year}
                      options={YEAR_OPTIONS}
                      onChange={(v) => updateHistoryFilter({ year: v })}
                    />
                    <Select
                      style={{ width: 120 }}
                      placeholder="表單類型"
                      allowClear
                      value={historyParams.requestType}
                      options={[
                        { value: "leave", label: "請假" },
                        { value: "overtime", label: "加班" },
                        { value: "makeup", label: "補卡" },
                      ]}
                      onChange={(v) =>
                        updateHistoryFilter({
                          requestType: v,
                          applicantId: undefined,
                        })
                      }
                    />
                    <Select
                      style={{ width: 140 }}
                      placeholder="申請人"
                      allowClear
                      value={historyParams.applicantId}
                      options={(applicants ?? []).map((a) => ({
                        value: a.id,
                        label: `${a.employeeNo} ${a.name}`,
                      }))}
                      onChange={(v) => updateHistoryFilter({ applicantId: v })}
                    />
                  </Space>
                  <Table
                    rowKey="id"
                    columns={historyColumns}
                    dataSource={historyResult?.data ?? []}
                    loading={loadingHistory}
                    pagination={{
                      current: historyParams.page,
                      pageSize: historyParams.limit,
                      total: historyResult?.meta.total ?? 0,
                      showSizeChanger: false,
                      onChange: (page) =>
                        setHistoryParams((p) => ({ ...p, page })),
                    }}
                    scroll={{ x: "max-content" }}
                    locale={{ emptyText: "目前沒有已簽核的紀錄" }}
                  />
                </>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`${noteModal.action === "approve" ? "核准" : "駁回"}簽核 — ${noteModal.item ? REQUEST_TYPE_LABEL[noteModal.item.requestType] : ""}`}
        open={noteModal.visible}
        onOk={handleAction}
        onCancel={() => {
          setNoteModal({ visible: false, action: "approve", item: null });
          setNote("");
        }}
        okText={noteModal.action === "approve" ? "確認核准" : "確認駁回"}
        okButtonProps={{ danger: noteModal.action === "reject" }}
        width={520}
      >
        {noteModal.item && (
          <div>
            <p style={{ marginBottom: 4 }}>
              <strong>申請人：</strong>
              {noteModal.item.employeeName}
            </p>
            <ApprovalDetailPanel item={noteModal.item} />
          </div>
        )}
        <div style={{ marginTop: 16 }}>
          <p style={{ marginBottom: 4 }}>
            <strong>備註（選填）</strong>
          </p>
          <Input.TextArea
            rows={3}
            placeholder="輸入核准或駁回備註"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      </Modal>
    </>
  );
}
