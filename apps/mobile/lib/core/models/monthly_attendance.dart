// lib/core/models/monthly_attendance.dart
import 'attendance_record.dart';
export 'attendance_record.dart' show DayLeaveInfo, DayOvertimeInfo, DayMakeupInfo;

class MonthlyAttendanceSummary {
  final int attendanceDays;
  final int lateTimes;
  final int earlyLeaveTimes;
  final double leaveHours;
  final double overtimeHours;

  const MonthlyAttendanceSummary({
    required this.attendanceDays,
    required this.lateTimes,
    required this.earlyLeaveTimes,
    required this.leaveHours,
    required this.overtimeHours,
  });

  factory MonthlyAttendanceSummary.fromJson(Map<String, dynamic> json) =>
      MonthlyAttendanceSummary(
        attendanceDays: (json['attendanceDays'] as num?)?.toInt() ?? 0,
        lateTimes: (json['lateTimes'] as num?)?.toInt() ?? 0,
        earlyLeaveTimes: (json['earlyLeaveTimes'] as num?)?.toInt() ?? 0,
        leaveHours: (json['leaveHours'] as num?)?.toDouble() ?? 0,
        overtimeHours: (json['overtimeHours'] as num?)?.toDouble() ?? 0,
      );
}

class MonthlyAttendance {
  final int year;
  final int month;
  final MonthlyAttendanceSummary? summary;
  final List<AttendanceRecord> records;
  final List<DayLeaveInfo> allLeaves;
  final List<DayOvertimeInfo> allOvertimes;
  final List<DayMakeupInfo> allMakeups;

  const MonthlyAttendance({
    required this.year,
    required this.month,
    this.summary,
    required this.records,
    this.allLeaves = const [],
    this.allOvertimes = const [],
    this.allMakeups = const [],
  });

  List<DayLeaveInfo> leavesForDate(String dateStr) => allLeaves
      .where((l) => l.startDate.compareTo(dateStr) <= 0 && l.endDate.compareTo(dateStr) >= 0)
      .toList();

  List<DayOvertimeInfo> overtimesForDate(String dateStr) =>
      allOvertimes.where((o) => o.date == dateStr).toList();

  List<DayMakeupInfo> makeupsForDate(String dateStr) =>
      allMakeups.where((m) => m.date == dateStr).toList();

  factory MonthlyAttendance.fromJson(Map<String, dynamic> json) =>
      MonthlyAttendance(
        year: json['year'] as int,
        month: json['month'] as int,
        summary: json['summary'] != null
            ? MonthlyAttendanceSummary.fromJson(
                json['summary'] as Map<String, dynamic>)
            : null,
        records: (json['records'] as List<dynamic>)
            .map((r) => AttendanceRecord.fromJson(r as Map<String, dynamic>))
            .toList(),
        allLeaves: (json['allLeaves'] as List<dynamic>?)
                ?.map((e) => DayLeaveInfo.fromJson(e as Map<String, dynamic>))
                .toList() ??
            const [],
        allOvertimes: (json['allOvertimes'] as List<dynamic>?)
                ?.map((e) => DayOvertimeInfo.fromJson(e as Map<String, dynamic>))
                .toList() ??
            const [],
        allMakeups: (json['allMakeups'] as List<dynamic>?)
                ?.map((e) => DayMakeupInfo.fromJson(e as Map<String, dynamic>))
                .toList() ??
            const [],
      );
}
