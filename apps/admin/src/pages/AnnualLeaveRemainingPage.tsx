import { useState } from "react";
import {
  Card,
  Table,
  Space,
  Button,
  Select,
  Row,
  Col,
  Statistic,
  message,
} from "antd";
import { DownloadOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  useAnnualLeaveRemaining,
  downloadAnnualLeaveRemainingExport,
} from "../api/hooks/useReports";
import type { AnnualLeaveRemainingRecord } from "../api/types";

const YEARS = Array.from({ length: 5 }, (_, i) => dayjs().year() - i);

export default function AnnualLeaveRemainingPage() {
  const [year, setYear] = useState(dayjs().year());
  const [exporting, setExporting] = useState(false);

  const { data, isLoading } = useAnnualLeaveRemaining(year);

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadAnnualLeaveRemainingExport(year);
    } catch {
      message.error("匯出失敗，請稍後再試");
    } finally {
      setExporting(false);
    }
  };

  const columns: ColumnsType<AnnualLeaveRemainingRecord> = [
    { title: "員工編號", dataIndex: "empNo", width: 110 },
    { title: "姓名", dataIndex: "name", width: 110 },
    {
      title: "部門",
      dataIndex: "department",
      width: 140,
      render: (v) => v ?? "-",
    },
    {
      title: "到職日",
      dataIndex: "hireDate",
      width: 120,
    },
    {
      title: "年度特休天數",
      dataIndex: "totalDays",
      width: 130,
      align: "center",
    },
    {
      title: "已使用",
      dataIndex: "usedDays",
      width: 100,
      align: "center",
    },
    {
      title: "剩餘天數",
      dataIndex: "remainingDays",
      width: 110,
      align: "center",
      render: (v: number, r) =>
        v === 0 && r.totalDays > 0 ? (
          <span style={{ color: "#ff4d4f", fontWeight: 600 }}>{v}</span>
        ) : (
          <span style={{ fontWeight: 600 }}>{v}</span>
        ),
    },
  ];

  return (
    <Card
      title={`年度剩餘特休總表（${year} 年）`}
      style={{ margin: 24 }}
      extra={
        <Space>
          <Select
            value={year}
            onChange={setYear}
            style={{ width: 100 }}
            options={YEARS.map((y) => ({ value: y, label: `${y} 年` }))}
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
      {data && (
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={6}>
            <Statistic title="員工人數" value={data.summary.totalEmployees} />
          </Col>
          <Col span={6}>
            <Statistic
              title="年度特休總天數"
              value={data.summary.totalDays}
              suffix="天"
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="已使用總天數"
              value={data.summary.usedDays}
              suffix="天"
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="剩餘總天數"
              value={data.summary.remainingDays}
              suffix="天"
              valueStyle={{ color: "#1677ff" }}
            />
          </Col>
        </Row>
      )}

      <Table
        rowKey="employeeId"
        columns={columns}
        dataSource={data?.records ?? []}
        loading={isLoading}
        pagination={false}
        size="small"
      />
    </Card>
  );
}
