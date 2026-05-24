import { useEffect, useMemo } from "react";
import {
  Alert,
  Button,
  Calendar,
  Card,
  Col,
  Descriptions,
  Empty,
  Row,
  Space,
  Statistic,
  Tag,
  Typography,
} from "antd";
import {
  CalendarOutlined,
  ClockCircleOutlined,
  EditOutlined,
  EnvironmentOutlined,
  InfoCircleOutlined,
  LeftOutlined,
  ReloadOutlined,
  RightOutlined,
  TableOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  useMonthlyAttendance,
  useTodayAttendance,
} from "../../api/hooks/useAttendance";
import type {
  AttendanceRecord,
  AttendanceRecordStatus,
  DayLeaveInfo,
  DayMakeupInfo,
  DayOvertimeInfo,
} from "../../api/types";
import { useAuthContext } from "../../lib/authContext";

const { Title, Text } = Typography;

const STATUS_MARKER_CONFIG: Record<
  AttendanceRecordStatus,
  { label: string; color: string }
> = {
  normal: { label: "正常", color: "#52c41a" },
  late: { label: "遲到", color: "#faad14" },
  early_leave: { label: "早退", color: "#fa8c16" },
  absent: { label: "缺席", color: "#ff4d4f" },
  insufficient_hours: { label: "工時不足", color: "#ff7a45" },
  missing_clock_out: { label: "未打下班卡", color: "#ff4d4f" },
  not_clocked: { label: "未打卡", color: "#d9d9d9" },
};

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

const TODAY_STATUS_TEXT: Record<AttendanceRecordStatus, string> = {
  normal: "今天出勤狀態正常。",
  late: "今天已出現遲到紀錄。",
  early_leave: "今天已出現早退紀錄。",
  absent: "今天沒有打卡紀錄。",
  insufficient_hours: "今天工時尚未達標。",
  missing_clock_out: "今天尚未完成下班打卡。",
  not_clocked: "今天尚未完成打卡。",
};

const ATTENDANCE_METHOD_LABEL = {
  gps: "GPS",
  wifi: "Wi-Fi",
  remote: "外勤",
} as const;

const OVERTIME_TYPE_LABEL = {
  weekday: "平日",
  weekend: "週末",
  holiday: "假日",
  typhoon: "颱風",
} as const;

const MAKEUP_TYPE_LABEL = {
  clock_in: "補上班卡",
  clock_out: "補下班卡",
} as const;

const REQUEST_STATUS_LABEL = {
  pending: "待簽核",
  approved: "已核准",
  rejected: "已退回",
  cancelled: "已取消",
} as const;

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

function buildParams(
  current: URLSearchParams,
  year: number,
  month: number,
  date?: string,
) {
  const next = new URLSearchParams(current);
  next.set("year", String(year));
  next.set("month", String(month));
  if (date) {
    next.set("date", date);
  }
  return next;
}

function getDefaultDate(
  year: number,
  month: number,
  todayDate?: string | null,
) {
  const currentMonth = dayjs(todayDate ?? undefined);
  if (currentMonth.year() === year && currentMonth.month() + 1 === month) {
    return currentMonth.format("YYYY-MM-DD");
  }
  return dayjs(`${year}-${String(month).padStart(2, "0")}-01`).format(
    "YYYY-MM-DD",
  );
}

function getDayStatusTag(record?: AttendanceRecord, hasLeave?: boolean) {
  if (record) {
    const config = STATUS_CONFIG[record.status] ?? STATUS_CONFIG.not_clocked;
    return <Tag color={config.color}>{config.label}</Tag>;
  }
  if (hasLeave) return <Tag color="processing">請假</Tag>;
  return <Tag>無紀錄</Tag>;
}

function formatDaySummary(leaves: DayLeaveInfo[]) {
  if (!leaves.length) return "-";
  return leaves
    .map((leave) => `${leave.leaveTypeName} ${leave.hours}h`)
    .join("、");
}

function formatTime(value: string | null | undefined) {
  return value ? dayjs(value).format("HH:mm") : "-";
}

function formatMethodLabel(
  method: AttendanceRecord["clockInMethod"] | null | undefined,
) {
  if (!method) return "未記錄";
  return ATTENDANCE_METHOD_LABEL[method] ?? method;
}

function MarkerDot({
  color,
  outlined = false,
}: {
  color: string;
  outlined?: boolean;
}) {
  return (
    <span
      style={{
        width: 8,
        height: 8,
        borderRadius: 999,
        display: "inline-block",
        background: outlined ? "#fff" : color,
        border: outlined ? `2px solid ${color}` : "none",
        boxShadow: outlined ? "0 0 0 1px rgba(0,0,0,0.03)" : undefined,
      }}
    />
  );
}

function MarkerLegend({
  color,
  label,
  outlined = false,
}: {
  color: string;
  label: string;
  outlined?: boolean;
}) {
  return (
    <Space size={8} align="center">
      <MarkerDot color={color} outlined={outlined} />
      <Text type="secondary" style={{ fontSize: 12 }}>
        {label}
      </Text>
    </Space>
  );
}

function DetailMetric({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent: string;
}) {
  return (
    <div
      style={{
        borderRadius: 14,
        border: `1px solid ${accent}22`,
        background: `${accent}10`,
        padding: "12px 14px",
        minHeight: 88,
      }}
    >
      <Text type="secondary" style={{ fontSize: 12 }}>
        {label}
      </Text>
      <div
        style={{
          color: accent,
          fontSize: 22,
          fontWeight: 700,
          lineHeight: 1.2,
          marginTop: 6,
        }}
      >
        {value}
      </div>
      {hint ? (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {hint}
        </Text>
      ) : null}
    </div>
  );
}

function DetailEventItem({
  tone,
  kind,
  title,
  subtitle,
  status,
}: {
  tone: string;
  kind: string;
  title: string;
  subtitle: string;
  status: string;
}) {
  return (
    <div
      style={{
        borderRadius: 14,
        border: `1px solid ${tone}22`,
        borderLeft: `4px solid ${tone}`,
        background: `${tone}08`,
        padding: "12px 14px",
      }}
    >
      <Row justify="space-between" align="top" gutter={[12, 12]}>
        <Col flex="auto">
          <Space direction="vertical" size={4} style={{ width: "100%" }}>
            <Space wrap size={8}>
              <Tag color={tone}>{kind}</Tag>
              <Text strong>{title}</Text>
            </Space>
            <Text type="secondary">{subtitle}</Text>
          </Space>
        </Col>
        <Col>
          <Tag>
            {REQUEST_STATUS_LABEL[
              status as keyof typeof REQUEST_STATUS_LABEL
            ] ?? status}
          </Tag>
        </Col>
      </Row>
    </div>
  );
}

export default function MyAttendancePage() {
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

  const selectedDateText = searchParams.get("date");
  const selectedDate =
    selectedDateText && dayjs(selectedDateText).isValid()
      ? dayjs(selectedDateText)
      : dayjs(getDefaultDate(activeYear, activeMonth, todayData?.date));

  const {
    data: monthlyData,
    isLoading: isMonthlyLoading,
    error: monthlyError,
    refetch: refetchMonthly,
  } = useMonthlyAttendance(activeYear, activeMonth);

  useEffect(() => {
    const normalizedDate = getDefaultDate(
      activeYear,
      activeMonth,
      todayData?.date,
    );
    const nextDate =
      selectedDate.year() === activeYear &&
      selectedDate.month() + 1 === activeMonth
        ? selectedDate.format("YYYY-MM-DD")
        : normalizedDate;

    if (
      searchParams.get("year") !== String(activeYear) ||
      searchParams.get("month") !== String(activeMonth) ||
      searchParams.get("date") !== nextDate
    ) {
      setSearchParams(
        buildParams(searchParams, activeYear, activeMonth, nextDate),
        {
          replace: true,
        },
      );
    }
  }, [
    activeMonth,
    activeYear,
    searchParams,
    selectedDate,
    setSearchParams,
    todayData?.date,
  ]);

  const currentMonth = dayjs(todayData?.date ?? undefined);
  const isCurrentMonth =
    activeYear === currentMonth.year() &&
    activeMonth === currentMonth.month() + 1;

  const recordMap = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    for (const record of monthlyData?.records ?? []) {
      map.set(record.date, record);
    }
    return map;
  }, [monthlyData?.records]);

  const overtimeMap = useMemo(() => {
    const map = new Map<string, DayOvertimeInfo[]>();
    for (const overtime of monthlyData?.allOvertimes ?? []) {
      const existing = map.get(overtime.date) ?? [];
      existing.push(overtime);
      map.set(overtime.date, existing);
    }
    return map;
  }, [monthlyData?.allOvertimes]);

  const makeupMap = useMemo(() => {
    const map = new Map<string, DayMakeupInfo[]>();
    for (const makeup of monthlyData?.allMakeups ?? []) {
      const existing = map.get(makeup.date) ?? [];
      existing.push(makeup);
      map.set(makeup.date, existing);
    }
    return map;
  }, [monthlyData?.allMakeups]);

  const selectedDateKey = selectedDate.format("YYYY-MM-DD");
  const selectedRecord = recordMap.get(selectedDateKey);
  const selectedLeaves = (monthlyData?.allLeaves ?? []).filter(
    (leave) =>
      leave.startDate <= selectedDateKey && leave.endDate >= selectedDateKey,
  );
  const selectedOvertimes = overtimeMap.get(selectedDateKey) ?? [];
  const selectedMakeups = makeupMap.get(selectedDateKey) ?? [];
  const selectedEvents = [
    ...selectedLeaves.map((leave) => ({
      id: `leave-${leave.id}`,
      tone: "#1677ff",
      kind: "請假",
      title: leave.leaveTypeName,
      subtitle: `${leave.hours}h ・ ${leave.startDate} ~ ${leave.endDate}`,
      status: leave.overallStatus,
    })),
    ...selectedOvertimes.map((overtime) => ({
      id: `overtime-${overtime.id}`,
      tone: "#13a8a8",
      kind: "加班",
      title: `${overtime.startTime} - ${overtime.endTime}`,
      subtitle: `${overtime.hours}h ・ ${OVERTIME_TYPE_LABEL[overtime.overtimeType] ?? overtime.overtimeType}`,
      status: overtime.overallStatus,
    })),
    ...selectedMakeups.map((makeup) => ({
      id: `makeup-${makeup.id}`,
      tone: "#2f54eb",
      kind: "補卡",
      title: `${makeup.makeupTime}`,
      subtitle: MAKEUP_TYPE_LABEL[makeup.type] ?? makeup.type,
      status: makeup.overallStatus,
    })),
  ];
  const remoteDays =
    monthlyData?.records.filter((record) => record.isRemote).length ?? 0;

  const detailHeadline = selectedRecord
    ? TODAY_STATUS_TEXT[selectedRecord.status]
    : selectedLeaves.length > 0
      ? "當日主要為請假資料。"
      : selectedOvertimes.length > 0
        ? "當日有加班紀錄。"
        : selectedMakeups.length > 0
          ? "當日有補卡紀錄。"
          : "當日沒有打卡或申請紀錄。";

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
    const nextDate = getDefaultDate(
      next.year(),
      next.month() + 1,
      todayData?.date,
    );
    setSearchParams(
      buildParams(searchParams, next.year(), next.month() + 1, nextDate),
    );
  };

  const renderCalendarCell = (value: Dayjs) => {
    if (value.month() + 1 !== activeMonth || value.year() !== activeYear)
      return null;

    const dateKey = value.format("YYYY-MM-DD");
    const record = recordMap.get(dateKey);
    const hasLeave = (monthlyData?.allLeaves ?? []).some(
      (leave) => leave.startDate <= dateKey && leave.endDate >= dateKey,
    );
    const hasOvertime = overtimeMap.has(dateKey);
    const hasMakeup = makeupMap.has(dateKey);
    const markers: Array<{ key: string; color: string; outlined?: boolean }> =
      [];

    if (!record && !hasLeave && !hasOvertime && !hasMakeup) return null;

    if (record) {
      const config =
        STATUS_MARKER_CONFIG[record.status] ?? STATUS_MARKER_CONFIG.not_clocked;
      markers.push({ key: `status-${record.status}`, color: config.color });
    }
    if (hasLeave) {
      markers.push({ key: "leave", color: "#1677ff", outlined: true });
    }
    if (hasOvertime) {
      markers.push({ key: "overtime", color: "#13a8a8" });
    }
    if (hasMakeup) {
      markers.push({ key: "makeup", color: "#2f54eb" });
    }
    if (record?.isRemote) {
      markers.push({ key: "remote", color: "#722ed1" });
    }

    return (
      <div
        style={{
          minHeight: 18,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 4,
          flexWrap: "wrap",
          paddingTop: 4,
        }}
      >
        {markers.slice(0, 5).map((marker) => (
          <MarkerDot
            key={marker.key}
            color={marker.color}
            outlined={marker.outlined}
          />
        ))}
      </div>
    );
  };

  return (
    <Space orientation="vertical" size={16} style={{ width: "100%" }}>
      <Card>
        <Row justify="space-between" align="middle" gutter={[16, 16]}>
          <Col>
            <Space orientation="vertical" size={4}>
              <Title level={4} style={{ margin: 0 }}>
                <CalendarOutlined /> 我的出勤
              </Title>
              <Text type="secondary">
                查看每日打卡、請假、加班與補卡關聯資訊
              </Text>
            </Space>
          </Col>
          <Col>
            <Space wrap>
              <Button
                icon={<TableOutlined />}
                onClick={() =>
                  navigate(
                    `/my/attendance/report?year=${activeYear}&month=${activeMonth}`,
                  )
                }
              >
                查看月報表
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

      {(todayError || monthlyError) && (
        <Alert
          showIcon
          type="error"
          message="出勤資料載入失敗"
          description="請稍後再試，或重新整理頁面。"
        />
      )}

      {isClockExempt ? (
        <Card>
          <Space orientation="vertical" size={16} style={{ width: "100%" }}>
            <Alert
              showIcon
              type="info"
              message="您目前不納入差勤統計"
              description="老闆與免打卡員工不顯示出勤統計、異常標記與每日出勤面板，可改由其他自助服務查看請假、加班與補卡資料。"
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
            <Col xs={24} xl={8}>
              <Card title="今日狀態" loading={isTodayLoading}>
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="日期">
                    {todayData?.date ?? dayjs().format("YYYY-MM-DD")}
                  </Descriptions.Item>
                  <Descriptions.Item label="狀態">
                    {getDayStatusTag(
                      todayData
                        ? {
                            date: todayData.date,
                            clockIn: todayData.clockIn,
                            clockOut: todayData.clockOut,
                            clockInMethod: todayData.clockInMethod,
                            clockOutMethod: todayData.clockOutMethod,
                            status: todayData.status,
                            isRemote: todayData.isRemote,
                            photoUrl: todayData.photoUrl,
                            clockOutPhotoUrl: todayData.clockOutPhotoUrl,
                            leaves: [],
                          }
                        : undefined,
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="上班時間">
                    {formatTime(todayData?.clockIn)}
                  </Descriptions.Item>
                  <Descriptions.Item label="下班時間">
                    {formatTime(todayData?.clockOut)}
                  </Descriptions.Item>
                </Descriptions>
                <Alert
                  style={{ marginTop: 16 }}
                  showIcon
                  type="info"
                  message={
                    TODAY_STATUS_TEXT[todayData?.status ?? "not_clocked"]
                  }
                />
              </Card>
            </Col>
            <Col xs={24} xl={16}>
              <Row gutter={[16, 16]}>
                {summaryCards.map((card) => (
                  <Col xs={24} sm={12} lg={8} key={card.key}>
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
            </Col>
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={14}>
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
                            dayjs(`${activeYear}-${activeMonth}-01`).add(
                              1,
                              "month",
                            ),
                          )
                        }
                        disabled={isCurrentMonth || isTodayLoading}
                      >
                        下月
                      </Button>
                    </Space>
                  </Col>
                  <Col>
                    <Text type="secondary">點選日期可查看右側單日明細</Text>
                  </Col>
                </Row>

                <div
                  style={{
                    marginTop: 16,
                    marginBottom: 12,
                    padding: "10px 14px",
                    borderRadius: 16,
                    border: "1px solid #f0f0f0",
                    background:
                      "linear-gradient(180deg, #fcfcfd 0%, #f7f9fc 100%)",
                  }}
                >
                  <Space
                    orientation="vertical"
                    size={8}
                    style={{ width: "100%" }}
                  >
                    <Text strong style={{ fontSize: 12, letterSpacing: 0.3 }}>
                      圖例
                    </Text>
                    <Space wrap size={[18, 8]}>
                      <MarkerLegend color="#52c41a" label="正常" />
                      <MarkerLegend color="#faad14" label="遲到" />
                      <MarkerLegend color="#fa8c16" label="早退" />
                      <MarkerLegend color="#ff4d4f" label="缺卡 / 缺席" />
                    </Space>
                    <Space wrap size={[18, 8]}>
                      <MarkerLegend color="#722ed1" label="外勤" />
                      <MarkerLegend color="#1677ff" label="請假" outlined />
                      <MarkerLegend color="#13a8a8" label="加班" />
                      <MarkerLegend color="#2f54eb" label="補卡" />
                    </Space>
                  </Space>
                </div>

                <Calendar
                  fullscreen={false}
                  value={selectedDate}
                  validRange={[
                    dayjs("2024-01-01"),
                    currentMonth.endOf("month"),
                  ]}
                  headerRender={() => null}
                  cellRender={(value) => renderCalendarCell(value)}
                  onSelect={(value) => {
                    setSearchParams(
                      buildParams(
                        searchParams,
                        value.year(),
                        value.month() + 1,
                        value.format("YYYY-MM-DD"),
                      ),
                    );
                  }}
                />
              </Card>
            </Col>

            <Col xs={24} lg={10}>
              <Card
                title={
                  <Space orientation="vertical" size={2}>
                    <Text strong style={{ fontSize: 16 }}>
                      {selectedDate.format("YYYY-MM-DD")}
                    </Text>
                    <Text type="secondary">單日出勤與申請明細</Text>
                  </Space>
                }
                extra={getDayStatusTag(
                  selectedRecord,
                  selectedLeaves.length > 0,
                )}
              >
                {!selectedRecord &&
                !selectedLeaves.length &&
                !selectedOvertimes.length &&
                !selectedMakeups.length ? (
                  <Empty description="當日沒有打卡或申請紀錄" />
                ) : (
                  <Space
                    orientation="vertical"
                    size={18}
                    style={{ width: "100%" }}
                  >
                    <div
                      style={{
                        borderRadius: 18,
                        border: "1px solid #eef2f7",
                        background:
                          "linear-gradient(180deg, #ffffff 0%, #f7faff 100%)",
                        padding: 18,
                      }}
                    >
                      <Space
                        orientation="vertical"
                        size={14}
                        style={{ width: "100%" }}
                      >
                        <Row
                          justify="space-between"
                          align="top"
                          gutter={[12, 12]}
                        >
                          <Col flex="auto">
                            <Space orientation="vertical" size={6}>
                              <Space size={8}>
                                <ClockCircleOutlined
                                  style={{ color: "#1677ff" }}
                                />
                                <Text strong style={{ fontSize: 15 }}>
                                  當日打卡摘要
                                </Text>
                              </Space>
                              <Text type="secondary">{detailHeadline}</Text>
                            </Space>
                          </Col>
                          <Col>
                            {selectedRecord?.isRemote ? (
                              <Tag
                                color="purple"
                                icon={<EnvironmentOutlined />}
                              >
                                外勤
                              </Tag>
                            ) : null}
                          </Col>
                        </Row>

                        <Row gutter={[10, 10]}>
                          <Col xs={12} md={12}>
                            <DetailMetric
                              label="上班時間"
                              value={formatTime(selectedRecord?.clockIn)}
                              hint={formatMethodLabel(
                                selectedRecord?.clockInMethod,
                              )}
                              accent="#1677ff"
                            />
                          </Col>
                          <Col xs={12} md={12}>
                            <DetailMetric
                              label="下班時間"
                              value={formatTime(selectedRecord?.clockOut)}
                              hint={formatMethodLabel(
                                selectedRecord?.clockOutMethod,
                              )}
                              accent="#13a8a8"
                            />
                          </Col>
                          <Col xs={12} md={12}>
                            <DetailMetric
                              label="工時"
                              value={
                                selectedRecord?.workHours
                                  ? `${selectedRecord.workHours.toFixed(2)}h`
                                  : "-"
                              }
                              hint="當日累計"
                              accent="#722ed1"
                            />
                          </Col>
                          <Col xs={12} md={12}>
                            <DetailMetric
                              label="遲到 / 早退"
                              value={
                                (selectedRecord?.lateMinutes ?? 0) > 0 ||
                                (selectedRecord?.earlyLeaveMinutes ?? 0) > 0
                                  ? `${selectedRecord?.lateMinutes ?? 0} / ${selectedRecord?.earlyLeaveMinutes ?? 0}`
                                  : "-"
                              }
                              hint="單位：分鐘"
                              accent="#fa8c16"
                            />
                          </Col>
                        </Row>
                      </Space>
                    </div>

                    <div
                      style={{
                        borderRadius: 18,
                        border: "1px solid #f0f0f0",
                        background: "#fff",
                        padding: 18,
                      }}
                    >
                      <Space
                        orientation="vertical"
                        size={14}
                        style={{ width: "100%" }}
                      >
                        <Space size={8}>
                          <InfoCircleOutlined style={{ color: "#595959" }} />
                          <Text strong style={{ fontSize: 15 }}>
                            當日事件
                          </Text>
                        </Space>

                        {selectedEvents.length ? (
                          <Space
                            orientation="vertical"
                            size={10}
                            style={{ width: "100%" }}
                          >
                            {selectedEvents.map((event) => (
                              <DetailEventItem
                                key={event.id}
                                tone={event.tone}
                                kind={event.kind}
                                title={event.title}
                                subtitle={event.subtitle}
                                status={event.status}
                              />
                            ))}
                          </Space>
                        ) : (
                          <div
                            style={{
                              borderRadius: 14,
                              background: "#fafafa",
                              padding: "12px 14px",
                            }}
                          >
                            <Text type="secondary">
                              當日沒有請假、加班或補卡申請。
                            </Text>
                          </div>
                        )}
                      </Space>
                    </div>

                    <div
                      style={{
                        borderRadius: 16,
                        border: "1px solid #e6f4ff",
                        background: "#f6fbff",
                        padding: "12px 14px",
                      }}
                    >
                      <Space orientation="vertical" size={4}>
                        <Text strong>當日摘要</Text>
                        <Text type="secondary">
                          {selectedEvents.length
                            ? `請假 ${selectedLeaves.length} 筆、加班 ${selectedOvertimes.length} 筆、補卡 ${selectedMakeups.length} 筆。${formatDaySummary(selectedLeaves) !== "-" ? ` ${formatDaySummary(selectedLeaves)}` : ""}`
                            : detailHeadline}
                        </Text>
                      </Space>
                    </div>
                  </Space>
                )}
              </Card>
            </Col>
          </Row>
        </>
      )}
    </Space>
  );
}
