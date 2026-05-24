// lib/core/models/today_attendance.dart
class TodayAttendance {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? clockInMethod; // 'gps' | 'wifi'
  final String? clockOutMethod;
  final bool isRemote;
  final String status; // normal | late | early_leave | absent | not_clocked
  final String? photoUrl;

  const TodayAttendance({
    required this.date,
    this.clockIn,
    this.clockOut,
    this.clockInMethod,
    this.clockOutMethod,
    this.isRemote = false,
    this.status = 'not_clocked',
    this.photoUrl,
  });

  factory TodayAttendance.fromJson(Map<String, dynamic> json) =>
      TodayAttendance(
        date: json['date'] as String,
        clockIn: json['clockIn'] != null
            ? DateTime.parse(json['clockIn'] as String)
            : null,
        clockOut: json['clockOut'] != null
            ? DateTime.parse(json['clockOut'] as String)
            : null,
        clockInMethod: json['clockInMethod'] as String?,
        clockOutMethod: json['clockOutMethod'] as String?,
        isRemote: json['isRemote'] as bool? ?? false,
        status: json['status'] as String? ?? 'not_clocked',
        photoUrl: json['photoUrl'] as String?,
      );
}
