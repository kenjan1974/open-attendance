// lib/features/attendance/presentation/monthly_report_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../clock_in/attendance_api.dart';
import '../../../core/models/monthly_attendance.dart';
import '../../../core/models/attendance_record.dart';
import '../../../shared/widgets/error_retry.dart';
import '../../auth/auth_notifier.dart';

class MonthlyReportScreen extends ConsumerStatefulWidget {
  final int? initialYear;
  final int? initialMonth;

  const MonthlyReportScreen({
    this.initialYear,
    this.initialMonth,
    super.key,
  });

  @override
  ConsumerState<MonthlyReportScreen> createState() =>
      _MonthlyReportScreenState();
}

class _MonthlyReportScreenState extends ConsumerState<MonthlyReportScreen> {
  late DateTime _month;

  @override
  void initState() {
    super.initState();
    _month = DateTime(
      widget.initialYear ?? DateTime.now().year,
      widget.initialMonth ?? DateTime.now().month,
    );
  }

  void _prevMonth() => setState(() {
        _month = DateTime(_month.year, _month.month - 1);
      });

  void _nextMonth() {
    final now = DateTime.now();
    if (_month.year < now.year ||
        (_month.year == now.year && _month.month < now.month)) {
      setState(() => _month = DateTime(_month.year, _month.month + 1));
    }
  }

  @override
  Widget build(BuildContext context) {
    final asyncValue =
        ref.watch(monthlyAttendanceProvider((_month.year, _month.month)));
    final theme = Theme.of(context);
    final isCurrentMonth = _month.year == DateTime.now().year &&
        _month.month == DateTime.now().month;
    final employee = ref.watch(authProvider).employee;
    final isExempt = employee?.isClockExempt ?? false;

    return Scaffold(
      appBar: AppBar(
        title: const Text('月出勤報表'),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () => ref.invalidate(
                monthlyAttendanceProvider((_month.year, _month.month))),
          ),
        ],
      ),
      body: Column(
        children: [
          if (isExempt)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              color: Colors.deepPurple.shade50,
              child: Row(
                children: [
                  Icon(Icons.verified_user, color: Colors.deepPurple.shade400),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      employee?.role == 99
                          ? '您是老闆，本報表不統計差勤資料。'
                          : '您為免打卡員工，本報表不統計差勤資料。',
                      style: TextStyle(
                          color: Colors.deepPurple.shade900, fontSize: 13),
                    ),
                  ),
                ],
              ),
            ),
          // 月份切換器
          Container(
            color: theme.colorScheme.surface,
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton(
                  icon: const Icon(Icons.chevron_left),
                  tooltip: '上個月',
                  onPressed: _prevMonth,
                ),
                Text(
                  '${_month.year} 年 ${_month.month} 月',
                  style: theme.textTheme.titleMedium,
                ),
                IconButton(
                  icon: Icon(Icons.chevron_right,
                      color: isCurrentMonth ? Colors.grey : null),
                  tooltip: '下個月',
                  onPressed: isCurrentMonth ? null : _nextMonth,
                ),
              ],
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: asyncValue.when(
              loading: () =>
                  const Center(child: CircularProgressIndicator()),
              error: (e, _) => ErrorRetry(
                message: '載入失敗：$e',
                onRetry: () => ref.invalidate(
                    monthlyAttendanceProvider((_month.year, _month.month))),
              ),
              data: (monthly) => _buildReport(monthly),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildReport(MonthlyAttendance? monthly) {
    if (monthly == null) {
      return const Center(child: Text('本月暫無出勤資料'));
    }

    final records = monthly.records;
    final summary = monthly.summary;

    // 優先使用 API 回傳的 summary，否則 fallback 從 records 計算
    final int attendanceDays = summary?.attendanceDays ??
        records
            .where((r) =>
                r.status == 'normal' ||
                r.status == 'late' ||
                r.status == 'early_leave')
            .length;
    final int lateTimes = summary?.lateTimes ??
        records.where((r) => r.status == 'late').length;
    final int earlyLeaveTimes = summary?.earlyLeaveTimes ??
        records.where((r) => r.status == 'early_leave').length;
    final double leaveHours = summary?.leaveHours ?? 0;
    final double overtimeHours = summary?.overtimeHours ?? 0;
    final int remoteCount = records.where((r) => r.isRemote).length;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        // 出勤概覽卡
        _SectionCard(
          title: '出勤概覽',
          child: Column(
            children: [
              Row(
                children: [
                  _StatTile('出勤天數', attendanceDays.toString(), Colors.green),
                  _StatTile('遲到次數', lateTimes.toString(), Colors.orange),
                  _StatTile(
                      '早退次數', earlyLeaveTimes.toString(), Colors.yellow.shade700),
                ],
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  _StatTile(
                      '請假時數', leaveHours.toStringAsFixed(1), Colors.blue),
                  _StatTile('加班時數', overtimeHours.toStringAsFixed(1),
                      Colors.purple),
                  _StatTile('外勤天數', remoteCount.toString(), Colors.teal),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),

        // 每日明細
        _SectionCard(
          title: '每日出勤明細',
          child: Column(
            children: records.map((r) => _DayRow(record: r)).toList(),
          ),
        ),
      ],
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({required this.title, required this.child});
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: Theme.of(context).textTheme.titleSmall),
            const Divider(),
            child,
          ],
        ),
      ),
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile(this.label, this.value, this.color);
  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        margin: const EdgeInsets.symmetric(horizontal: 4),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withValues(alpha: 0.3)),
        ),
        child: Column(
          children: [
            Text(value,
                style: TextStyle(
                    fontSize: 22, fontWeight: FontWeight.bold, color: color)),
            Text(label, style: TextStyle(fontSize: 11, color: color)),
          ],
        ),
      ),
    );
  }
}

class _DayRow extends StatelessWidget {
  const _DayRow({required this.record});
  final AttendanceRecord record;

  static const _statusLabel = {
    'normal': '正常',
    'late': '遲到',
    'early_leave': '早退',
    'absent': '缺席',
    'insufficient_hours': '時數不足',
    'missing_clock_out': '未打下班卡',
  };

  static const _statusColor = {
    'normal': Colors.green,
    'late': Colors.orange,
    'early_leave': Colors.orange,
    'absent': Colors.red,
    'insufficient_hours': Colors.orange,
    'missing_clock_out': Colors.red,
  };

  static Icon _methodIcon(String? method) => switch (method) {
        'gps' =>
          const Icon(Icons.location_on, size: 14, color: Colors.blue),
        'wifi' => const Icon(Icons.wifi, size: 14, color: Colors.green),
        'remote' =>
          const Icon(Icons.travel_explore, size: 14, color: Colors.orange),
        _ => const Icon(Icons.remove, size: 14, color: Colors.transparent),
      };

  @override
  Widget build(BuildContext context) {
    final parts = record.date.split('-');
    final dateLabel = '${parts[1]}/${parts[2]}';
    final color = _statusColor[record.status] ?? Colors.grey;
    final label = _statusLabel[record.status] ?? '未打卡';

    String timeText = '--';
    if (record.clockIn != null) {
      final inTime = TimeOfDay.fromDateTime(record.clockIn!.toLocal());
      final outTime = record.clockOut != null
          ? TimeOfDay.fromDateTime(record.clockOut!.toLocal()).format(context)
          : '--:--';
      timeText = '${inTime.format(context)} ~ $outTime';
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        children: [
          SizedBox(
            width: 40,
            child: Text(dateLabel,
                style: const TextStyle(fontWeight: FontWeight.w500)),
          ),
          Container(
            padding:
                const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(4),
            ),
            child: Text(label,
                style: TextStyle(fontSize: 11, color: color)),
          ),
          const SizedBox(width: 4),
          _methodIcon(record.clockInMethod),
          const SizedBox(width: 2),
          _methodIcon(record.clockOutMethod),
          const Spacer(),
          if (record.workHours != null)
            Padding(
              padding: const EdgeInsets.only(right: 8),
              child: Text(
                '${record.workHours!.toStringAsFixed(1)}h',
                style: TextStyle(
                    fontSize: 11, color: Colors.grey.shade600),
              ),
            ),
          Text(timeText,
              style: const TextStyle(fontSize: 12, color: Colors.grey)),
        ],
      ),
    );
  }
}
