import { useState } from "react";
import {
  Table,
  Select,
  Row,
  Col,
  Button,
  InputNumber,
  Modal,
  message,
  Spin,
  Tooltip,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useLeaveBalances,
  useUpdateLeaveBalance,
  useInitializeLeaveBalances,
} from "../api/hooks/useLeaveBalances";
import { useEmployees } from "../api/hooks/useEmployees";
import type { LeaveBalance } from "../api/types";

const CURRENT_YEAR = dayjs().year();
const YEAR_OPTIONS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1].map(
  (y) => ({ value: y, label: `${y} 年` }),
);

export default function LeaveBalancesPage() {
  const [year, setYear] = useState(CURRENT_YEAR);
  const [empId, setEmpId] = useState<string | undefined>();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editVal, setEditVal] = useState<number>(0);

  const { data: balances = [], isLoading } = useLeaveBalances({
    year,
    employeeId: empId,
  });
  const { data: empData } = useEmployees({ limit: 200, status: "active" });
  const updateBalance = useUpdateLeaveBalance();
  const initialize = useInitializeLeaveBalances();

  const empOptions = (empData?.data ?? []).map((e) => ({
    value: e.id,
    label: e.name,
  }));

  const onInitialize = () => {
    Modal.confirm({
      title: `初始化 ${year} 年特休額度`,
      content:
        "將依據員工到職日和年資規則自動設定特休天數。已有資料將覆蓋（used_days 不變）。",
      okText: "確認初始化",
      cancelText: "取消",
      onOk: async () => {
        try {
          const result = await initialize.mutateAsync(year);
          message.success(`已初始化 ${result.initialized} 位員工的特休額度`);
        } catch {
          message.error("初始化失敗");
        }
      },
    });
  };

  const onSaveEdit = async (id: string) => {
    try {
      await updateBalance.mutateAsync({ id, totalDays: editVal });
      message.success("已更新");
      setEditingId(null);
    } catch {
      message.error("更新失敗");
    }
  };

  const columns: ColumnsType<LeaveBalance> = [
    { title: "員工", dataIndex: ["employee", "name"], width: 100 },
    { title: "假別", dataIndex: ["leaveType", "name"], width: 90 },
    {
      title: "核給天數",
      dataIndex: "totalDays",
      width: 140,
      render: (v: number, record) => {
        if (editingId === record.id) {
          return (
            <InputNumber
              defaultValue={v}
              min={0}
              step={0.5}
              size="small"
              style={{ width: 80 }}
              onChange={(val) => setEditVal(val ?? 0)}
              onPressEnter={() => onSaveEdit(record.id)}
              onBlur={() => onSaveEdit(record.id)}
              autoFocus
            />
          );
        }
        return (
          <Tooltip title="點擊編輯天數">
            <span
              style={{
                cursor: "pointer",
                textDecoration: "underline dotted",
                color: "#1677ff",
              }}
              onClick={() => {
                setEditingId(record.id);
                setEditVal(v);
              }}
            >
              {v} 天
            </span>
          </Tooltip>
        );
      },
    },
    {
      title: "已使用",
      dataIndex: "usedDays",
      width: 90,
      render: (v) => `${v} 天`,
    },
    {
      title: "剩餘",
      dataIndex: "remainingDays",
      width: 90,
      render: (v) => `${v} 天`,
    },
  ];

  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 16 }}>
        假期額度管理
      </div>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8 }}>
        <Row gutter={12} style={{ marginBottom: 16 }} align="middle">
          <Col>
            <Select
              value={year}
              onChange={setYear}
              options={YEAR_OPTIONS}
              style={{ width: 120 }}
            />
          </Col>
          <Col>
            <Select
              placeholder="篩選員工"
              allowClear
              showSearch
              optionFilterProp="label"
              options={empOptions}
              style={{ width: 160 }}
              onChange={(v) => setEmpId(v)}
            />
          </Col>
          <Col flex="auto" />
          <Col>
            <Button
              type="primary"
              onClick={onInitialize}
              loading={initialize.isPending}
            >
              初始化特休額度
            </Button>
          </Col>
        </Row>
        {isLoading ? (
          <Spin style={{ display: "block", margin: "40px auto" }} />
        ) : (
          <Table
            rowKey="id"
            columns={columns}
            dataSource={balances}
            pagination={false}
            size="middle"
          />
        )}
      </div>
    </div>
  );
}
