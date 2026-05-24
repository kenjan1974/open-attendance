import { useEffect, useMemo } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Row,
  Space,
  Statistic,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import {
  CalendarOutlined,
  EditOutlined,
  LeftOutlined,
  ReloadOutlined,
  RightOutlined,
  TableOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs, { type Dayjs } from "dayjs";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  useMonthlyAttendance,
  useTodayAttendance,
} from "../../api/hooks/useAttendance";
import type {
  AttendanceRecord,
  AttendanceRecordStatus,
  DayMakeupInfo,
} from "../../api/types";
import { useAuthContext } from "../../lib/authContext";

const { Title, Text } = Typography;

const STATUS_CONFIG: Record<
  AttendanceRecordStatus,
  { label: string; color: string }
> = {
  normal: { label: "正常", color: "success" },
  late: { label: "遲到", color: "warning" },
  early_leave: { label: "早退", color: "orange" },
  absent: { label: "缺席", color: "error" },
  insufficient_hours: { label: "工時不足", color: "orange" },
  missing_clock_out: { label: "未打下班卡", color: "error" },
  not_clocked: { label: "未打卡", color: "default" },
};

function parseMonthParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 12
    ? parsed
    : fallback;
}

function parseYearParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 2000 ? parsed : fallback;
}

function buildMonthParams(
  current: URLSearchParams,
  year: number,
  month: number,
) {
  const next = new URLSearchParams(current);
  next.set("year", String(year));
  next.set("month", String(month));
  return next;
}

export default function MyAttendanceReportPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isClockExempt } = useAuthContext();

  const {
    data: todayData,
    isLoading: isTodayLoading,
    error: todayError,
    refetch: refetchToday,
  } = useTodayAttendance();

  const currentMonthBase = dayjs(todayData?.date ?? undefined);
  const activeYear = parseYearParam(
    searchParams.get("year"),
    currentMonthBase.year(),
  );
  const activeMonth = parseMonthParam(
    searchParams.get("month"),
    currentMonthBase.month() + 1,
  );

  const {
    data: monthlyData,
    isLoading: isMonthlyLoading,
    error: monthlyError,
    refetch: refetchMonthly,
  } = useMonthlyAttendance(activeYear, activeMonth);

  useEffect(() => {
    const currentYearText = searchParams.get("year");
    const currentMonthText = searchParams.get("month");
    if (
      currentYearText !== String(activeYear) ||
      currentMonthText !== String(activeMonth)
    ) {
      setSearchParams(buildMonthParams(searchParams, activeYear, activeMonth), {
        replace: true,
      });
    }
  }, [activeMonth, activeYear, searchParams, setSearchParams]);

  const currentMonth = dayjs(todayData?.date ?? undefined);
  const isCurrentMonth =
    activeYear === currentMonth.year() &&
    activeMonth === currentMonth.month() + 1;

  const makeupMap = useMemo(() => {
    const map = new Map<string, DayMakeupInfo[]>();
    for (const makeup of monthlyData?.allMakeups ?? []) {
      const existing = map.get(makeup.date) ?? [];
      existing.push(makeup);
      map.set(makeup.date, existing);
    }
    return map;
  }, [monthlyData?.allMakeups]);

  const latestRecordDate = monthlyData?.records.at(-1)?.date ?? null;
  const remoteDays =
    monthlyData?.records.filter((record) => record.isRemote).length ?? 0;
  const abnormalDays =
    monthlyData?.records.filter(
      (record) => record.status !== "normal" && record.status !== "not_clocked",
    ).length ?? 0;

  const summaryCards = [
    {
      key: "attendanceDays",
      title: "出勤天數",
      value: monthlyData?.summary.attendanceDays ?? 0,
      color: "#52c41a",
    },
    {
      key: "lateTimes",
      title: "遲到次數",
      value: monthlyData?.summary.lateTimes ?? 0,
      color: "#fa8c16",
    },
    {
      key: "earlyLeaveTimes",
      title: "早退次數",
      value: monthlyData?.summary.earlyLeaveTimes ?? 0,
      color: "#fa541c",
    },
    {
      key: "leaveHours",
      title: "請假時數",
      value: monthlyData?.summary.leaveHours ?? 0,
      color: "#1677ff",
      precision: 1,
      suffix: "h",
    },
    {
      key: "overtimeHours",
      title: "加班時數",
      value: monthlyData?.summary.overtimeHours ?? 0,
      color: "#13a8a8",
      precision: 1,
      suffix: "h",
    },
    {
      key: "remoteDays",
      title: "外勤天數",
      value: remoteDays,
      color: "#722ed1",
    },
  ];

  const handleRefresh = async () => {
    await Promise.all([refetchToday(), refetchMonthly()]);
  };

  const handleChangeMonth = (next: Dayjs) => {
    setSearchParams(
      buildMonthParams(searchParams, next.year(), next.month() + 1),
    );
  };

  const columns: ColumnsType<AttendanceRecord> = [
    {
      title: "日期",
      dataIndex: "date",
      key: "date",
      width: 96,
      render: (value: string) => dayjs(value).format("MM/DD"),
    },
    {
      title: "星期",
      dataIndex: "date",
      key: "weekday",
      width: 80,
      render: (value: string) => dayjs(value).format("ddd"),
    },
    {
      title: "上班",
      dataIndex: "clockIn",
      key: "clockIn",
      width: 90,
      render: (value: string | null) =>
        value ? dayjs(value).format("HH:mm") : "-",
    },
    {
      title: "下班",
      dataIndex: "clockOut",
      key: "clockOut",
      width: 90,
      render: (value: string | null) =>
        value ? dayjs(value).format("HH:mm") : "-",
    },
    {
      title: "狀態",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (value: AttendanceRecordStatus) => {
        const config = STATUS_CONFIG[value] ?? STATUS_CONFIG.not_clocked;
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: "遲到",
      dataIndex: "lateMinutes",
      key: "lateMinutes",
      width: 90,
      align: "center",
      render: (value?: number | null) =>
        value && value > 0 ? (
          <Text style={{ color: "#fa8c16" }}>{value} 分</Text>
        ) : (
          "-"
        ),
    },
    {
      title: "早退",
      dataIndex: "earlyLeaveMinutes",
      key: "earlyLeaveMinutes",
      width: 90,
      align: "center",
      render: (value?: number | null) =>
        value && value > 0 ? (
          <Text style={{ color: "#fa541c" }}>{value} 分</Text>
        ) : (
          "-"
        ),
    },
    {
      title: "請假",
      dataIndex: "leaves",
      key: "leaves",
      width: 180,
      render: (leaves: AttendanceRecord["leaves"]) => {
        if (!leaves.length) return "-";
        const text = leaves
          .map((leave) => `${leave.leaveTypeName} ${leave.hours}h`)
          .join("、");
        return <Tooltip title={text}>{text}</Tooltip>;
      },
    },
    {
      title: "加班",
      dataIndex: "overtimeHours",
      key: "overtimeHours",
      width: 90,
      align: "center",
      render: (value?: number) =>
        value && value > 0 ? (
          <Text style={{ color: "#13a8a8" }}>{value}h</Text>
        ) : (
          "-"
        ),
    },
    {
      title: "外勤",
      dataIndex: "isRemote",
      key: "isRemote",
      width: 80,
      align: "center",
      render: (value: boolean) =>
        value ? <Tag color="blue">外勤</Tag> : <Text type="secondary">否</Text>,
    },
    {
      title: "備註",
      key: "remarks",
      render: (_, record) => {
        const notes: string[] = [];
        const makeups = makeupMap.get(record.date) ?? [];
        if (!record.clockOut && record.clockIn) notes.push("尚未完成下班打卡");
        if (makeups.length) notes.push(`補卡 ${makeups.length} 筆`);
        if (record.workHours && record.workHours > 0) {
          notes.push(`工時 ${record.workHours.toFixed(2)}h`);
        }
        return notes.length ? notes.join("、") : "-";
      },
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col>
            <Space direction="vertical" size={4}>
              <Title level={4} style={{ margin: 0 }}>
                <TableOutlined /> 月出勤報表
              </Title>
              <Text type="secondary">
                {activeYear} 年 {activeMonth} 月個人出勤摘要與每日明細
              </Text>
            </Space>
          </Col>
          <Col>
            <Space wrap>
              <Button
                icon={<CalendarOutlined />}
                onClick={() =>
                  navigate(
                    `/my/attendance?year=${activeYear}&month=${activeMonth}`,
                  )
                }
              >
                回到出勤紀錄
              </Button>
              <Button icon={<ReloadOutlined />} onClick={handleRefresh}>
                重新整理
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card>
        <Descriptions column={{ xs: 1, md: 4 }} bordered size="small">
          <Descriptions.Item label="姓名">
            {user?.name ?? "-"}
          </Descriptions.Item>
          <Descriptions.Item label="工號">
            {user?.empNo ?? "-"}
          </Descriptions.Item>
          <Descriptions.Item label="部門">
            {user?.departmentName ?? "-"}
          </Descriptions.Item>
          <Descriptions.Item label="班別">
            <Space>
              <span>{user?.shiftName ?? "-"}</span>
              {isClockExempt && <Tag color="purple">免打卡身分</Tag>}
            </Space>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col>
            <Space>
              <Button
                icon={<LeftOutlined />}
                onClick={() =>
                  handleChangeMonth(
                    dayjs(`${activeYear}-${activeMonth}-01`).subtract(
                      1,
                      "month",
                    ),
                  )
                }
              >
                上月
              </Button>
              <Text strong style={{ fontSize: 16 }}>
                {activeYear} 年 {activeMonth} 月
              </Text>
              <Button
                icon={<RightOutlined />}
                onClick={() =>
                  handleChangeMonth(
                    dayjs(`${activeYear}-${activeMonth}-01`).add(1, "month"),
                  )
                }
                disabled={isCurrentMonth || isTodayLoading}
              >
                下月
              </Button>
            </Space>
          </Col>
          <Col>
            <Text type="secondary">
              已計算至 {todayData?.date ?? dayjs().format("YYYY-MM-DD")}
            </Text>
          </Col>
        </Row>
      </Card>

      {(todayError || monthlyError) && (
        <Alert
          showIcon
          type="error"
          message="月出勤資料載入失敗"
          description="請稍後再試，或重新整理頁面。"
        />
      )}

      {isClockExempt ? (
        <Card>
          <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <Alert
              showIcon
              type="info"
              message="您目前不納入差勤統計"
              description="老闆與免打卡員工不顯示月出勤統計與每日出勤報表，可改由其他自助服務查看請假、加班與補卡資料。"
            />
            <Space wrap>
              <Button onClick={() => navigate("/my/leave-requests")}>
                我的請假
              </Button>
              <Button
                icon={<ThunderboltOutlined />}
                onClick={() => navigate("/my/overtime-requests")}
              >
                我的加班
              </Button>
              <Button
                icon={<EditOutlined />}
                onClick={() => navigate("/my/makeup-requests")}
              >
                我的補卡
              </Button>
            </Space>
          </Space>
        </Card>
      ) : (
        <>
          <Row gutter={[16, 16]}>
            {summaryCards.map((card) => (
              <Col xs={24} sm={12} lg={8} xl={4} key={card.key}>
                <Card loading={isMonthlyLoading}>
                  <Statistic
                    title={card.title}
                    value={card.value}
                    precision={card.precision}
                    suffix={card.suffix}
                    valueStyle={{ color: card.color }}
                  />
                </Card>
              </Col>
            ))}
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} xl={12}>
              <Card title="本月摘要" loading={isMonthlyLoading}>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="已記錄天數">
                    {monthlyData?.records.length ?? 0} 天
                  </Descriptions.Item>
                  <Descriptions.Item label="異常天數">
                    {abnormalDays} 天
                  </Descriptions.Item>
                  <Descriptions.Item label="最近一筆紀錄">
                    {latestRecordDate ?? "-"}
                  </Descriptions.Item>
                </Descriptions>
              </Card>
            </Col>
            <Col xs={24} xl={12}>
              <Card title="本月提醒" loading={isMonthlyLoading}>
                <Space direction="vertical" size={8}>
                  {abnormalDays > 0 ? (
                    <Text type="warning">
                      本月目前有 {abnormalDays} 天出現遲到、早退或缺卡狀態。
                    </Text>
                  ) : (
                    <Text style={{ color: "#389e0d" }}>
                      本月目前出勤狀態穩定。
                    </Text>
                  )}
                  {(monthlyData?.summary.leaveHours ?? 0) > 0 && (
                    <Text type="secondary">
                      本月請假 {monthlyData?.summary.leaveHours.toFixed(1)}{" "}
                      小時。
                    </Text>
                  )}
                  {(monthlyData?.summary.overtimeHours ?? 0) > 0 && (
                    <Text type="secondary">
                      本月加班 {monthlyData?.summary.overtimeHours.toFixed(1)}{" "}
                      小時。
                    </Text>
                  )}
                  {remoteDays > 0 && (
                    <Text type="secondary">
                      本月有 {remoteDays} 天外勤紀錄。
                    </Text>
                  )}
                </Space>
              </Card>
            </Col>
          </Row>

          <Card title="每日出勤明細" loading={isMonthlyLoading}>
            {!isMonthlyLoading && !monthlyData?.records.length ? (
              <Empty description="本月尚無出勤紀錄" />
            ) : (
              <Table
                rowKey="date"
                columns={columns}
                dataSource={monthlyData?.records ?? []}
                pagination={false}
                size="small"
                scroll={{ x: 1080 }}
              />
            )}
          </Card>
        </>
      )}
    </Space>
  );
}
