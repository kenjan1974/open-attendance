// lib/core/models/makeup_request.dart
import 'leave_request.dart'; // 共用 ApprovalStep

/// 補卡申請單
class MakeupRequest {
  final String id;
  final String date;
  final String makeupTime;
  final String type; // 'clock_in' | 'clock_out'
  final String? reason;
  final String overallStatus;
  final ApprovalStep? step1;
  final DateTime createdAt;

  const MakeupRequest({
    required this.id,
    required this.date,
    required this.makeupTime,
    required this.type,
    this.reason,
    required this.overallStatus,
    this.step1,
    required this.createdAt,
  });

  String get typeLabel => type == 'clock_in' ? '上班卡' : '下班卡';

  factory MakeupRequest.fromJson(Map<String, dynamic> json) {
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

    return MakeupRequest(
      id: json['id'] as String,
      date: json['date'] as String,
      makeupTime: json['makeupTime'] as String,
      type: json['type'] as String,
      reason: json['reason'] as String?,
      overallStatus: json['overallStatus'] as String,
      step1: step1Data,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}
