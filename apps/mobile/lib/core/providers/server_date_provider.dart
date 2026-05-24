import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../features/clock_in/attendance_api.dart';

/// 從 /attendance/today 取得 server date，作為日期表單的唯一基準。
/// 未取得前不允許 fallback 本機日期。
final serverDateProvider = FutureProvider<DateTime>((ref) async {
  final attendance = await ref.watch(todayAttendanceProvider.future);
  if (attendance == null) throw Exception('無法取得伺服器日期');
  return DateUtils.dateOnly(DateTime.parse(attendance.date));
});
