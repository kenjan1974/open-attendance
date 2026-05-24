import { Descriptions, Spin } from "antd";
import { useLeaveRequest } from "../api/hooks/useLeaveRequests";
import { useOvertimeRequest } from "../api/hooks/useOvertimeRequests";
import { useMakeupRequest } from "../api/hooks/useMakeupRequests";
import type { PendingApprovalItem } from "../api/types";
import { OVERTIME_TYPE_LABEL, UNIT_LABEL } from "./approvalDetailShared";

export default function ApprovalDetailPanel({
  item,
}: {
  item: PendingApprovalItem;
}) {
  const leaveId = item.requestType === "leave" ? item.id : "";
  const overtimeId = item.requestType === "overtime" ? item.id : "";
  const makeupId = item.requestType === "makeup" ? item.id : "";

  const { data: leave, isLoading: ll } = useLeaveRequest(leaveId);
  const { data: overtime, isLoading: ol } = useOvertimeRequest(overtimeId);
  const { data: makeup, isLoading: ml } = useMakeupRequest(makeupId);

  if (ll || ol || ml) {
    return <Spin size="small" style={{ display: "block", margin: "8px 0" }} />;
  }

  if (item.requestType === "leave" && leave) {
    return (
      <Descriptions size="small" column={1} bordered style={{ marginTop: 8 }}>
        <Descriptions.Item label="假別">
          {leave.leaveType?.name ?? "-"}
        </Descriptions.Item>
        <Descriptions.Item label="日期">
          {leave.startDate}
          {leave.endDate !== leave.startDate ? ` ～ ${leave.endDate}` : ""}
        </Descriptions.Item>
        {leave.unit === "hour" && leave.startTime && (
          <Descriptions.Item label="時段">
            {leave.startTime} ～ {leave.endTime}
          </Descriptions.Item>
        )}
        <Descriptions.Item label="時數">
          {leave.hours} 小時（{UNIT_LABEL[leave.unit]}）
        </Descriptions.Item>
        {leave.reason && (
          <Descriptions.Item label="事由">{leave.reason}</Descriptions.Item>
        )}
      </Descriptions>
    );
  }

  if (item.requestType === "overtime" && overtime) {
    return (
      <Descriptions size="small" column={1} bordered style={{ marginTop: 8 }}>
        <Descriptions.Item label="加班日期">{overtime.date}</Descriptions.Item>
        <Descriptions.Item label="時段">
          {overtime.startTime} ～ {overtime.endTime}
        </Descriptions.Item>
        <Descriptions.Item label="時數">
          {overtime.hours} 小時
        </Descriptions.Item>
        <Descriptions.Item label="類型">
          {OVERTIME_TYPE_LABEL[overtime.overtimeType] ?? overtime.overtimeType}
        </Descriptions.Item>
        {overtime.reason && (
          <Descriptions.Item label="事由">{overtime.reason}</Descriptions.Item>
        )}
      </Descriptions>
    );
  }

  if (item.requestType === "makeup" && makeup) {
    return (
      <Descriptions size="small" column={1} bordered style={{ marginTop: 8 }}>
        <Descriptions.Item label="補卡日期">{makeup.date}</Descriptions.Item>
        <Descriptions.Item label="類型">
          {makeup.type === "clock_in" ? "上班卡" : "下班卡"}
        </Descriptions.Item>
        <Descriptions.Item label="補卡時間">
          {makeup.makeupTime}
        </Descriptions.Item>
        {makeup.reason && (
          <Descriptions.Item label="事由">{makeup.reason}</Descriptions.Item>
        )}
      </Descriptions>
    );
  }

  return <p style={{ marginTop: 8 }}>摘要：{item.summary}</p>;
}
