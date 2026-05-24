// lib/core/models/overtime_request.dart
import 'leave_request.dart'; // 共用 ApprovalStep

/// 加班申請單
class OvertimeRequest {
  final String id;
  final String date;
  final String startTime;
  final String endTime;
  final double hours;
  final String? reason;
  final String overtimeType; // 'weekday' | 'weekend' | 'holiday' | 'typhoon'
  final String overallStatus;
  final ApprovalStep? step1;
  final ApprovalStep? step2;
  final DateTime createdAt;

  const OvertimeRequest({
    required this.id,
    required this.date,
    required this.startTime,
    required this.endTime,
    required this.hours,
    this.reason,
    required this.overtimeType,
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

  static const _overtimeTypeLabels = {
    'weekday': '平日',
    'weekend': '假日',
    'holiday': '國定假日',
    'typhoon': '颱風天',
  };

  String get overtimeTypeLabel =>
      _overtimeTypeLabels[overtimeType] ?? overtimeType;

  factory OvertimeRequest.fromJson(Map<String, dynamic> json) {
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

    return OvertimeRequest(
      id: json['id'] as String,
      date: json['date'] as String,
      startTime: json['startTime'] as String,
      endTime: json['endTime'] as String,
      hours: _toDouble(json['hours']),
      reason: json['reason'] as String?,
      overtimeType: json['overtimeType'] as String,
      overallStatus: json['overallStatus'] as String,
      step1: step1Data,
      step2: step2Data,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}
