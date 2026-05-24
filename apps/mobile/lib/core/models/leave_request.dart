// lib/core/models/leave_request.dart

/// 簽核步驟
class ApprovalStep {
  final String? approverId;
  final String? approverName;
  final String? status; // 'pending' | 'approved' | 'rejected'
  final DateTime? approvedAt;
  final String? note;

  const ApprovalStep({
    this.approverId,
    this.approverName,
    this.status,
    this.approvedAt,
    this.note,
  });
}

/// 請假申請單
class LeaveRequest {
  final String id;
  final String leaveTypeId;
  final String? leaveTypeName;
  final String startDate;
  final String endDate;
  final String? startTime;
  final String? endTime;
  final String unit; // 'hour' | 'half_day' | 'day'
  final double hours;
  final String? reason;
  final String? attachmentUrl;
  final String overallStatus; // 'pending' | 'approved' | 'rejected' | 'cancelled'
  final ApprovalStep? step1;
  final ApprovalStep? step2;
  final DateTime createdAt;

  const LeaveRequest({
    required this.id,
    required this.leaveTypeId,
    this.leaveTypeName,
    required this.startDate,
    required this.endDate,
    this.startTime,
    this.endTime,
    required this.unit,
    required this.hours,
    this.reason,
    this.attachmentUrl,
    required this.overallStatus,
    this.step1,
    this.step2,
    required this.createdAt,
  });

  static double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value) ?? 0;
    return 0;
  }

  factory LeaveRequest.fromJson(Map<String, dynamic> json) {
    final step1Data = json['step1ApproverId'] != null
        ? ApprovalStep(
            approverId: json['step1ApproverId'] as String?,
            approverName:
                (json['step1Approver'] as Map<String, dynamic>?)?['name']
                    as String?,
            status: json['step1Status'] as String?,
            approvedAt: json['step1At'] != null
                ? DateTime.parse(json['step1At'] as String)
                : null,
            note: json['step1Note'] as String?,
          )
        : null;
    final step2Data = json['step2ApproverId'] != null
        ? ApprovalStep(
            approverId: json['step2ApproverId'] as String?,
            approverName:
                (json['step2Approver'] as Map<String, dynamic>?)?['name']
                    as String?,
            status: json['step2Status'] as String?,
            approvedAt: json['step2At'] != null
                ? DateTime.parse(json['step2At'] as String)
                : null,
            note: json['step2Note'] as String?,
          )
        : null;

    return LeaveRequest(
      id: json['id'] as String,
      leaveTypeId: json['leaveTypeId'] as String,
      leaveTypeName:
          (json['leaveType'] as Map<String, dynamic>?)?['name'] as String?,
      startDate: json['startDate'] as String,
      endDate: json['endDate'] as String,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
      unit: json['unit'] as String? ?? 'day',
      hours: _toDouble(json['hours']),
      reason: json['reason'] as String?,
      attachmentUrl: json['attachmentUrl'] as String?,
      overallStatus: json['overallStatus'] as String,
      step1: step1Data,
      step2: step2Data,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}
