// lib/core/models/leave_type.dart

/// 假別資料模型
class LeaveType {
  final String id;
  final String name;
  final String? code;
  final int? maxDays;
  final String minUnit; // 'hour' | 'half_day' | 'day'
  final double minUnitValue;
  final String payType; // 'full' | 'half' | 'unpaid'
  final bool needsApproval;
  final bool isBackendGranted;
  final bool requiresAttachment;
  final bool isActive;
  final int sortOrder;

  const LeaveType({
    required this.id,
    required this.name,
    this.code,
    this.maxDays,
    required this.minUnit,
    required this.minUnitValue,
    required this.payType,
    required this.needsApproval,
    required this.isBackendGranted,
    required this.requiresAttachment,
    required this.isActive,
    required this.sortOrder,
  });

  static int? _parseNullableInt(dynamic value) {
    if (value == null) return null;
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) {
      final parsedNum = num.tryParse(value);
      if (parsedNum != null) return parsedNum.toInt();
    }
    return null;
  }

  static double _parseDouble(dynamic value, {required double fallback}) {
    if (value == null) return fallback;
    if (value is num) return value.toDouble();
    if (value is String) {
      final parsedNum = num.tryParse(value);
      if (parsedNum != null) return parsedNum.toDouble();
    }
    return fallback;
  }

  factory LeaveType.fromJson(Map<String, dynamic> json) => LeaveType(
    id: json['id'] as String,
    name: json['name'] as String,
    code: json['code'] as String?,
    maxDays: _parseNullableInt(json['maxDays']),
    minUnit: json['minUnit'] as String? ?? 'day',
    minUnitValue: _parseDouble(json['minUnitValue'], fallback: 1.0),
    payType: json['payType'] as String? ?? 'full',
    needsApproval: json['needsApproval'] as bool? ?? true,
    isBackendGranted: json['isBackendGranted'] as bool? ?? false,
    requiresAttachment: json['requiresAttachment'] as bool? ?? false,
    isActive: json['isActive'] as bool? ?? true,
    sortOrder: _parseNullableInt(json['sortOrder']) ?? 0,
  );
}
