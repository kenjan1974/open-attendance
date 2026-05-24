class LeaveRequestPreview {
  final String leaveTypeId;
  final String leaveTypeName;
  final String startDate;
  final String endDate;
  final String unit;
  final double hours;
  final double chargeDays;
  final int workDays;
  final int calendarDays;
  final bool autoFilledEndDate;
  final bool isContinuous;
  final bool requiresApproval;
  final String? miscarriageSubtype;
  final String? startTime;
  final String? endTime;

  const LeaveRequestPreview({
    required this.leaveTypeId,
    required this.leaveTypeName,
    required this.startDate,
    required this.endDate,
    required this.unit,
    required this.hours,
    required this.chargeDays,
    required this.workDays,
    required this.calendarDays,
    required this.autoFilledEndDate,
    required this.isContinuous,
    required this.requiresApproval,
    this.miscarriageSubtype,
    this.startTime,
    this.endTime,
  });

  static double _parseDouble(dynamic value, {required double fallback}) {
    if (value == null) return fallback;
    if (value is num) return value.toDouble();
    if (value is String) {
      final parsed = num.tryParse(value);
      if (parsed != null) return parsed.toDouble();
    }
    return fallback;
  }

  static int _parseInt(dynamic value, {required int fallback}) {
    if (value == null) return fallback;
    if (value is int) return value;
    if (value is num) return value.toInt();
    if (value is String) {
      final parsed = num.tryParse(value);
      if (parsed != null) return parsed.toInt();
    }
    return fallback;
  }

  factory LeaveRequestPreview.fromJson(Map<String, dynamic> json) {
    return LeaveRequestPreview(
      leaveTypeId: json['leaveTypeId'] as String,
      leaveTypeName: json['leaveTypeName'] as String? ?? '',
      startDate: json['startDate'] as String,
      endDate: json['endDate'] as String,
      unit: json['unit'] as String? ?? 'day',
      hours: _parseDouble(json['hours'], fallback: 0),
      chargeDays: _parseDouble(json['chargeDays'], fallback: 0),
      workDays: _parseInt(json['workDays'], fallback: 0),
      calendarDays: _parseInt(json['calendarDays'], fallback: 0),
      autoFilledEndDate: json['autoFilledEndDate'] as bool? ?? false,
      isContinuous: json['isContinuous'] as bool? ?? false,
      requiresApproval: json['requiresApproval'] as bool? ?? true,
      miscarriageSubtype: json['miscarriageSubtype'] as String?,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
    );
  }
}