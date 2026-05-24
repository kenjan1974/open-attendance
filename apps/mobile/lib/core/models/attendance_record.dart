// lib/core/models/attendance_record.dart

class DayOvertimeInfo {
  final String id;
  final String date;
  final String startTime;
  final String endTime;
  final double hours;
  final String overtimeType;
  final String overallStatus;

  const DayOvertimeInfo({
    required this.id,
    required this.date,
    required this.startTime,
    required this.endTime,
    required this.hours,
    required this.overtimeType,
    required this.overallStatus,
  });

  static double _toDouble(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v) ?? 0;
    return 0;
  }

  static const _typeLabels = {
    'weekday': '平日',
    'weekend': '假日',
    'holiday': '國定假日',
    'typhoon': '颱風天',
  };
  String get overtimeTypeLabel => _typeLabels[overtimeType] ?? overtimeType;

  factory DayOvertimeInfo.fromJson(Map<String, dynamic> json) => DayOvertimeInfo(
    id: json['id'] as String,
    date: json['date'] as String,
    startTime: json['startTime'] as String,
    endTime: json['endTime'] as String,
    hours: _toDouble(json['hours']),
    overtimeType: json['overtimeType'] as String? ?? 'weekend',
    overallStatus: json['overallStatus'] as String? ?? 'approved',
  );
}

class DayMakeupInfo {
  final String id;
  final String date;
  final String makeupTime;
  final String type;
  final String overallStatus;

  const DayMakeupInfo({
    required this.id,
    required this.date,
    required this.makeupTime,
    required this.type,
    required this.overallStatus,
  });

  String get typeLabel => type == 'clock_in' ? '上班卡' : '下班卡';

  factory DayMakeupInfo.fromJson(Map<String, dynamic> json) => DayMakeupInfo(
    id: json['id'] as String,
    date: json['date'] as String,
    makeupTime: json['makeupTime'] as String,
    type: json['type'] as String? ?? 'clock_in',
    overallStatus: json['overallStatus'] as String? ?? 'pending',
  );
}

class DayLeaveInfo {
  final String id;
  final String leaveTypeName;
  final double hours;
  final String unit;
  final String overallStatus;
  final String startDate;
  final String endDate;

  const DayLeaveInfo({
    required this.id,
    required this.leaveTypeName,
    required this.hours,
    required this.unit,
    required this.overallStatus,
    required this.startDate,
    required this.endDate,
  });

  static double _toDouble(dynamic v) {
    if (v is num) return v.toDouble();
    if (v is String) return double.tryParse(v) ?? 0;
    return 0;
  }

  factory DayLeaveInfo.fromJson(Map<String, dynamic> json) => DayLeaveInfo(
    id: json['id'] as String,
    leaveTypeName: json['leaveTypeName'] as String? ?? '',
    hours: _toDouble(json['hours']),
    unit: json['unit'] as String? ?? 'day',
    overallStatus: json['overallStatus'] as String? ?? 'approved',
    startDate: json['startDate'] as String,
    endDate: json['endDate'] as String,
  );
}

class AttendanceRecord {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? clockInMethod;
  final String? clockOutMethod;
  final String? status;
  final bool isRemote;
  final double? workHours;
  final String? photoUrl;
  final String? clockOutPhotoUrl;
  final int? lateMinutes;
  final int? earlyLeaveMinutes;
  final double? overtimeHours;
  final List<DayLeaveInfo> leaves;

  const AttendanceRecord({
    required this.date,
    this.clockIn,
    this.clockOut,
    this.clockInMethod,
    this.clockOutMethod,
    this.status,
    this.isRemote = false,
    this.workHours,
    this.photoUrl,
    this.clockOutPhotoUrl,
    this.lateMinutes,
    this.earlyLeaveMinutes,
    this.overtimeHours,
    this.leaves = const [],
  });

  bool get hasEarlyLeave =>
      status == 'early_leave' || (earlyLeaveMinutes != null && earlyLeaveMinutes! > 0);

  bool get isLate =>
      status == 'late' || (lateMinutes != null && lateMinutes! > 0);

  factory AttendanceRecord.fromJson(Map<String, dynamic> json) =>
      AttendanceRecord(
        date: json['date'] as String,
        clockIn: json['clockIn'] != null
            ? DateTime.parse(json['clockIn'] as String)
            : null,
        clockOut: json['clockOut'] != null
            ? DateTime.parse(json['clockOut'] as String)
            : null,
        clockInMethod: json['clockInMethod'] as String?,
        clockOutMethod: json['clockOutMethod'] as String?,
        status: json['status'] as String?,
        isRemote: json['isRemote'] as bool? ?? false,
        workHours: (json['workHours'] as num?)?.toDouble(),
        photoUrl: json['photoUrl'] as String?,
        clockOutPhotoUrl: json['clockOutPhotoUrl'] as String?,
        lateMinutes: (json['lateMinutes'] as num?)?.toInt(),
        earlyLeaveMinutes: (json['earlyLeaveMinutes'] as num?)?.toInt(),
        overtimeHours: (json['overtimeHours'] as num?)?.toDouble(),
        leaves: (json['leaves'] as List<dynamic>?)
                ?.map((e) => DayLeaveInfo.fromJson(e as Map<String, dynamic>))
                .toList() ??
            const [],
      );
}
