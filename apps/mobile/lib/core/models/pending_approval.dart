// lib/core/models/pending_approval.dart

/// 待簽核 / 已簽核項目（由 /approvals/pending 與 /approvals/history 回傳）
class PendingApproval {
  final String id;
  final String requestType; // 'leave' | 'overtime' | 'makeup'
  final String employeeId;
  final String employeeName;
  final int currentStep; // 1 | 2
  final DateTime createdAt;
  final String summary;
  final String? approvalStatus; // 'approved' | 'rejected'
  final DateTime? actedAt;

  const PendingApproval({
    required this.id,
    required this.requestType,
    required this.employeeId,
    required this.employeeName,
    required this.currentStep,
    required this.createdAt,
    required this.summary,
    this.approvalStatus,
    this.actedAt,
  });

  String get requestTypeLabel => switch (requestType) {
    'leave' => '請假',
    'overtime' => '加班',
    'makeup' => '補卡',
    _ => requestType,
  };

  factory PendingApproval.fromJson(Map<String, dynamic> json) {
    return PendingApproval(
      id: json['id'] as String,
      requestType: json['requestType'] as String,
      employeeId: json['employeeId'] as String,
      employeeName: (json['employeeName'] as String?) ?? '',
      currentStep: (json['currentStep'] as num?)?.toInt() ?? 1,
      createdAt: DateTime.parse(json['createdAt'] as String),
      summary: (json['summary'] as String?) ?? '',
      approvalStatus: json['approvalStatus'] as String?,
      actedAt: json['actedAt'] != null
          ? DateTime.parse(json['actedAt'] as String)
          : null,
    );
  }
}
