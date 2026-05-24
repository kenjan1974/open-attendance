// lib/core/models/leave_balance.dart

/// 假期餘額
class LeaveBalance {
  final String id;
  final String leaveTypeId;
  final String? leaveTypeName;
  final String? leaveTypeCode;
  final int year;
  final double totalDays;
  final double usedDays;
  final double remainingDays;

  const LeaveBalance({
    required this.id,
    required this.leaveTypeId,
    this.leaveTypeName,
    this.leaveTypeCode,
    required this.year,
    required this.totalDays,
    required this.usedDays,
    required this.remainingDays,
  });

  static double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value) ?? 0;
    return 0;
  }

  static int _toInt(dynamic value) {
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) return int.tryParse(value) ?? 0;
    return 0;
  }

  factory LeaveBalance.fromJson(Map<String, dynamic> json) => LeaveBalance(
    id: json['id'] as String,
    leaveTypeId: json['leaveTypeId'] as String,
    leaveTypeName:
        (json['leaveType'] as Map<String, dynamic>?)?['name'] as String?,
    leaveTypeCode:
        (json['leaveType'] as Map<String, dynamic>?)?['code'] as String?,
    year: _toInt(json['year']),
    totalDays: _toDouble(json['totalDays']),
    usedDays: _toDouble(json['usedDays']),
    remainingDays: _toDouble(json['remainingDays']),
  );
}
