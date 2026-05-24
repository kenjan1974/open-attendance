// lib/features/attendance/presentation/attendance_calendar_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:table_calendar/table_calendar.dart';
import '../../clock_in/attendance_api.dart';
import '../../../core/models/monthly_attendance.dart';
import '../../../core/models/attendance_record.dart';
import '../../../shared/widgets/error_retry.dart';
import '../../auth/auth_notifier.dart';

class AttendanceCalendarScreen extends ConsumerStatefulWidget {
  const AttendanceCalendarScreen({super.key});

  @override
  ConsumerState<AttendanceCalendarScreen> createState() =>
      _AttendanceCalendarScreenState();
}

class _AttendanceCalendarScreenState
    extends ConsumerState<AttendanceCalendarScreen> {
  DateTime _focusedDay = DateTime.now();
  DateTime? _selectedDay;

  bool _isAnomaly(String? status, {AttendanceRecord? record}) {
    if (record != null && (record.isLate || record.hasEarlyLeave)) return true;
    return status == 'late' ||
        status == 'early_leave' ||
        status == 'absent' ||
        status == 'insufficient_hours' ||
        status == 'missing_clock_out';
  }

  Color _getStatusColor(String? status) {
    switch (status) {
      case 'normal':
        return Colors.green;
      case 'late':
        return Colors.yellow.shade700;
      case 'early_leave':
        return Colors.orange;
      case 'absent':
        return Colors.red;
      case 'insufficient_hours':
        return Colors.orange;
      case 'missing_clock_out':
        return Colors.red.shade300;
      default:
        return Colors.grey.shade300;
    }
  }

  String _getStatusLabel(String? status) {
    switch (status) {
      case 'normal':
        return '正常';
      case 'late':
        return '遲到';
      case 'early_leave':
        return '早退';
      case 'absent':
        return '缺席';
      case 'insufficient_hours':
        return '時數不足';
      case 'missing_clock_out':
        return '未打下班卡';
      default:
        return '未打卡';
    }
  }

  String _formatDateKey(DateTime date) =>
      '${date.year}-${date.month.toString().padLeft(2, '0')}-${date.day.toString().padLeft(2, '0')}';

  bool get _isCurrentMonth {
    final now = DateTime.now();
    return _focusedDay.year == now.year && _focusedDay.month == now.month;
  }

  void _prevMonth() {
    setState(() {
      _focusedDay = DateTime(_focusedDay.year, _focusedDay.month - 1);
      _selectedDay = null;
    });
  }

  void _nextMonth() {
    if (!_isCurrentMonth) {
      setState(() {
        _focusedDay = DateTime(_focusedDay.year, _focusedDay.month + 1);
        _selectedDay = null;
      });
    }
  }

  static bool _isAllowedPhotoUrl(String url) {
    final uri = Uri.tryParse(url);
    return uri != null &&
        uri.scheme == 'https' &&
        uri.host.endsWith('.supabase.co');
  }

  Widget _buildPhotoTile(String label, String url) {
    if (!_isAllowedPhotoUrl(url)) {
      return const SizedBox(
        height: 80,
        child: Center(child: Icon(Icons.broken_image, color: Colors.grey)),
      );
    }
    return GestureDetector(
      onTap: () => _showPhotoDialog(url),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: Colors.grey)),
          const SizedBox(height: 4),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: Image.network(
              url,
              height: 160,
              width: double.infinity,
              fit: BoxFit.cover,
              loadingBuilder: (context, child, progress) {
                if (progress == null) return child;
                return const SizedBox(
                  height: 160,
                  child: Center(child: CircularProgressIndicator()),
                );
              },
              errorBuilder: (context, error, stackTrace) => const SizedBox(
                height: 80,
                child: Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(Icons.broken_image, color: Colors.grey),
                      Text(
                        '載入失敗',
                        style: TextStyle(color: Colors.grey, fontSize: 11),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showPhotoDialog(String photoUrl) {
    if (!_isAllowedPhotoUrl(photoUrl)) return;
    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppBar(
              title: const Text('外勤打卡照片'),
              automaticallyImplyLeading: false,
              actions: [
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(ctx),
                ),
              ],
            ),
            InteractiveViewer(
              child: Image.network(
                photoUrl,
                fit: BoxFit.contain,
                errorBuilder: (context, error, stackTrace) => const SizedBox(
                  height: 200,
                  child: Center(child: Text('照片載入失敗')),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final monthlyAsync = ref.watch(
      monthlyAttendanceProvider((_focusedDay.year, _focusedDay.month)),
    );
    final employee = ref.watch(authProvider).employee;
    final isExempt = employee?.isClockExempt ?? false;

    return Scaffold(
      appBar: AppBar(
        title: const Text('出勤紀錄'),
        actions: [
          IconButton(
            icon: const Icon(Icons.bar_chart_outlined),
            tooltip: '月報表',
            onPressed: () => context.push(
              '/calendar/report',
              extra: (_focusedDay.year, _focusedDay.month),
            ),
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
                          ? '您是老闆，系統不會對您進行差勤異常判定。'
                          : '您為免打卡員工，系統不會對您進行差勤異常判定。',
                      style: TextStyle(
                        color: Colors.deepPurple.shade900,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          // 可存取的月份導覽列（table_calendar 內建 header 因 ExcludeSemantics 無法被自動化存取）
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              IconButton(
                icon: const Icon(Icons.chevron_left),
                tooltip: '上個月',
                onPressed: _prevMonth,
              ),
              Text(
                '${_focusedDay.year} 年 ${_focusedDay.month} 月',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              IconButton(
                icon: Icon(
                  Icons.chevron_right,
                  color: _isCurrentMonth ? Colors.grey : null,
                ),
                tooltip: '下個月',
                onPressed: _isCurrentMonth ? null : _nextMonth,
              ),
            ],
          ),
          TableCalendar(
            firstDay: DateTime(2024),
            lastDay: DateTime.now().add(const Duration(days: 30)),
            focusedDay: _focusedDay,
            headerVisible: false,
            selectedDayPredicate: (day) => isSameDay(_selectedDay, day),
            onDaySelected: (selectedDay, focusedDay) {
              setState(() {
                _selectedDay = selectedDay;
                _focusedDay = focusedDay;
              });
            },
            onPageChanged: (focusedDay) {
              setState(() {
                _focusedDay = focusedDay;
                _selectedDay = null;
              });
            },
            headerStyle: const HeaderStyle(
              formatButtonVisible: false,
              titleCentered: true,
            ),
            calendarStyle: const CalendarStyle(
              todayDecoration: BoxDecoration(
                color: Colors.blueAccent,
                shape: BoxShape.circle,
              ),
              selectedDecoration: BoxDecoration(
                color: Colors.blue,
                shape: BoxShape.circle,
              ),
            ),
            calendarBuilders: CalendarBuilders(
              markerBuilder: (context, date, events) {
                // 未來日期不標記
                if (date.isAfter(DateTime.now())) return null;
                // 週末不標記
                if (date.weekday == DateTime.saturday ||
                    date.weekday == DateTime.sunday) {
                  return null;
                }
                // 月份資料尚未載入時不標記
                if (monthlyAsync.value == null) return null;

                final dateStr = _formatDateKey(date);
                final record = monthlyAsync.value?.records
                    .where((r) => r.date == dateStr)
                    .firstOrNull;

                // 過去工作日無打卡紀錄 → 灰點（可能缺卡）
                final primaryColor = record == null
                    ? Colors.grey.shade400
                    : _getStatusColor(record.status);

                // 同時遲到+早退時，第二個點用早退色
                final hasDualAnomaly = !isExempt &&
                    record != null &&
                    record.isLate &&
                    record.hasEarlyLeave;

                return Positioned(
                  bottom: 1,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: primaryColor,
                        ),
                      ),
                      if (hasDualAnomaly)
                        Padding(
                          padding: const EdgeInsets.only(left: 2),
                          child: Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: _getStatusColor('early_leave'),
                            ),
                          ),
                        )
                      else if (!isExempt &&
                          record != null &&
                          _isAnomaly(record.status, record: record))
                        const Padding(
                          padding: EdgeInsets.only(left: 2),
                          child: Icon(
                            Icons.warning_amber,
                            size: 8,
                            color: Colors.orange,
                          ),
                        ),
                    ],
                  ),
                );
              },
            ),
          ),
          const Divider(height: 1),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(
                  monthlyAttendanceProvider((
                    _focusedDay.year,
                    _focusedDay.month,
                  )),
                );
                // 等待新的 Future 完成（成功或失敗都可以）
                await ref
                    .read(
                      monthlyAttendanceProvider((
                        _focusedDay.year,
                        _focusedDay.month,
                      )).future,
                    )
                    .catchError((_) => null);
              },
              child: monthlyAsync.when(
                data: (monthly) => _buildContent(monthly),
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (e, _) => ListView(
                  // ListView 讓 RefreshIndicator 可以觸發下拉
                  children: [
                    const SizedBox(height: 80),
                    ErrorRetry(
                      message: '載入失敗，請下拉重新整理或點重試',
                      onRetry: () => ref.invalidate(
                        monthlyAttendanceProvider((
                          _focusedDay.year,
                          _focusedDay.month,
                        )),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildContent(MonthlyAttendance? monthly) {
    if (_selectedDay == null) {
      // 顯示當月統計摘要
      return _buildMonthlySummary(monthly);
    }
    return _buildSelectedDayDetail(monthly);
  }

  Widget _buildMonthlySummary(MonthlyAttendance? monthly) {
    if (monthly == null) {
      return const Center(child: Text('本月暫無出勤資料'));
    }

    final records = monthly.records;
    final normalCount = records.where((r) => r.status == 'normal').length;
    final lateCount = records.where((r) => r.status == 'late').length;
    final earlyLeaveCount = records
        .where((r) => r.status == 'early_leave')
        .length;
    final absentCount = records.where((r) => r.status == 'absent').length;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          '${_focusedDay.year} 年 ${_focusedDay.month} 月出勤統計',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            _buildSummaryCard('正常', normalCount, Colors.green),
            const SizedBox(width: 8),
            _buildSummaryCard('遲到', lateCount, Colors.yellow.shade700),
            const SizedBox(width: 8),
            _buildSummaryCard('早退', earlyLeaveCount, Colors.orange),
            const SizedBox(width: 8),
            _buildSummaryCard('缺席', absentCount, Colors.red),
          ],
        ),
        const SizedBox(height: 16),
        const Text(
          '點擊日期查看詳細資訊',
          style: TextStyle(color: Colors.grey, fontSize: 12),
        ),
        const Divider(),
        ...records.map((r) => _buildRecordTile(r)),
      ],
    );
  }

  Widget _buildSummaryCard(String label, int count, Color color) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withValues(alpha: 0.3)),
        ),
        child: Column(
          children: [
            Text(
              '$count',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.bold,
                color: color,
              ),
            ),
            Text(label, style: TextStyle(fontSize: 12, color: color)),
          ],
        ),
      ),
    );
  }

  Widget _buildRecordTile(dynamic record) {
    final date = record.date as String;
    final parts = date.split('-');
    final displayDate = '${parts[1]}/${parts[2]}';

    return ListTile(
      leading: CircleAvatar(
        backgroundColor: _getStatusColor(record.status as String?),
        radius: 16,
        child: Text(
          displayDate,
          style: const TextStyle(color: Colors.white, fontSize: 10),
        ),
      ),
      title: Text(date),
      subtitle: Text(_getStatusLabel(record.status as String?)),
      trailing: record.clockIn != null
          ? Text(
              '${TimeOfDay.fromDateTime((record.clockIn as DateTime).toLocal()).format(context)}'
              ' - '
              '${record.clockOut != null ? TimeOfDay.fromDateTime((record.clockOut as DateTime).toLocal()).format(context) : '--:--'}',
              style: const TextStyle(fontSize: 12),
            )
          : null,
    );
  }

  Widget _buildStatusBadge(String? status) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: _getStatusColor(status).withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: _getStatusColor(status)),
      ),
      child: Text(
        _getStatusLabel(status),
        style: TextStyle(
          color: _getStatusColor(status),
          fontWeight: FontWeight.bold,
          fontSize: 12,
        ),
      ),
    );
  }

  Widget _buildLeaveCard(DayLeaveInfo leave) {
    final statusColor = leave.overallStatus == 'approved'
        ? Colors.green
        : leave.overallStatus == 'pending'
            ? Colors.orange
            : Colors.grey;

    String unitLabel;
    if (leave.unit == 'hour') {
      unitLabel = '${leave.hours.toStringAsFixed(1)}h';
    } else if (leave.unit == 'half_day') {
      unitLabel = '半天';
    } else {
      final days = (leave.hours / 8).toStringAsFixed(1);
      unitLabel = '$days天';
    }

    return Card(
      elevation: 0,
      color: Colors.blue.shade50,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(color: Colors.blue.shade200),
      ),
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.event_available, color: Colors.blue, size: 20),
        title: Text(
          leave.leaveTypeName,
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
        ),
        subtitle: Text(
          leave.startDate == leave.endDate
              ? leave.startDate
              : '${leave.startDate} ~ ${leave.endDate}',
          style: const TextStyle(fontSize: 12),
        ),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              unitLabel,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: statusColor.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: statusColor.withValues(alpha: 0.5)),
              ),
              child: Text(
                leave.overallStatus == 'approved'
                    ? '已核准'
                    : leave.overallStatus == 'pending'
                        ? '待審核'
                        : '其他',
                style: TextStyle(fontSize: 10, color: statusColor),
              ),
            ),
          ],
        ),
        onTap: () => context.push('/requests/leave/${leave.id}'),
      ),
    );
  }

  Widget _buildOvertimeCard(DayOvertimeInfo ot) {
    final statusColor = ot.overallStatus == 'approved'
        ? Colors.green
        : ot.overallStatus == 'pending'
            ? Colors.orange
            : Colors.grey;
    final hoursText = ot.hours % 1 == 0
        ? '${ot.hours.toInt()} 小時'
        : '${ot.hours} 小時';

    return Card(
      elevation: 0,
      color: Colors.orange.shade50,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(color: Colors.orange.shade200),
      ),
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.access_time_filled, color: Colors.orange, size: 20),
        title: Text(
          '${ot.overtimeTypeLabel}加班',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
        ),
        subtitle: Text(
          '${ot.startTime} ~ ${ot.endTime}（$hoursText）',
          style: const TextStyle(fontSize: 12),
        ),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(
            color: statusColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: statusColor.withValues(alpha: 0.5)),
          ),
          child: Text(
            ot.overallStatus == 'approved'
                ? '已核准'
                : ot.overallStatus == 'pending'
                    ? '待審核'
                    : '其他',
            style: TextStyle(fontSize: 10, color: statusColor),
          ),
        ),
        onTap: () => context.push('/requests/overtime/${ot.id}'),
      ),
    );
  }

  Widget _buildMakeupCard(DayMakeupInfo mk) {
    final statusColor = mk.overallStatus == 'approved'
        ? Colors.green
        : mk.overallStatus == 'pending'
            ? Colors.orange
            : Colors.grey;

    return Card(
      elevation: 0,
      color: Colors.purple.shade50,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: BorderSide(color: Colors.purple.shade200),
      ),
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.fingerprint, color: Colors.purple, size: 20),
        title: Text(
          '補${mk.typeLabel}',
          style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
        ),
        subtitle: Text('補卡時間：${mk.makeupTime}', style: const TextStyle(fontSize: 12)),
        trailing: Container(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
          decoration: BoxDecoration(
            color: statusColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: statusColor.withValues(alpha: 0.5)),
          ),
          child: Text(
            mk.overallStatus == 'approved'
                ? '已核准'
                : mk.overallStatus == 'pending'
                    ? '待審核'
                    : '其他',
            style: TextStyle(fontSize: 10, color: statusColor),
          ),
        ),
        onTap: () => context.push('/requests/makeup/${mk.id}'),
      ),
    );
  }

  Widget _buildSelectedDayDetail(MonthlyAttendance? monthly) {
    final dateStr = _formatDateKey(_selectedDay!);
    final record = monthly?.records.where((r) => r.date == dateStr).firstOrNull;
    final dateLeaves = monthly?.leavesForDate(dateStr) ?? const [];
    final dateOvertimes = monthly?.overtimesForDate(dateStr) ?? const [];
    final dateMakeups = monthly?.makeupsForDate(dateStr) ?? const [];

    return SingleChildScrollView(
      child: Card(
        margin: const EdgeInsets.all(16),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    '${_selectedDay!.year}/${_selectedDay!.month}/${_selectedDay!.day}',
                    style: Theme.of(context).textTheme.titleMedium,
                  ),
                  if (record != null)
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _buildStatusBadge(record.status),
                        // 遲到同時早退：顯示額外早退徽章
                        if (record.isLate && record.hasEarlyLeave)
                          Padding(
                            padding: const EdgeInsets.only(left: 4),
                            child: _buildStatusBadge('early_leave'),
                          ),
                      ],
                    ),
                ],
              ),
              const Divider(),
              if (record != null) ...[
                ListTile(
                  leading: const Icon(Icons.login, color: Colors.green),
                  title: const Text('上班時間'),
                  trailing: Text(
                    record.clockIn != null
                        ? TimeOfDay.fromDateTime(
                            record.clockIn!.toLocal(),
                          ).format(context)
                        : '無記錄',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                ),
                ListTile(
                  leading: const Icon(Icons.logout, color: Colors.orange),
                  title: const Text('下班時間'),
                  trailing: Text(
                    record.clockOut != null
                        ? TimeOfDay.fromDateTime(
                            record.clockOut!.toLocal(),
                          ).format(context)
                        : '無記錄',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                ),
                // 異常分鐘數明細
                if (record.isLate && record.lateMinutes != null)
                  ListTile(
                    dense: true,
                    leading: Icon(
                      Icons.schedule,
                      color: Colors.yellow.shade700,
                      size: 20,
                    ),
                    title: Text(
                      '遲到 ${record.lateMinutes} 分鐘',
                      style: TextStyle(
                        color: Colors.yellow.shade800,
                        fontSize: 13,
                      ),
                    ),
                  ),
                if (record.hasEarlyLeave && record.earlyLeaveMinutes != null)
                  ListTile(
                    dense: true,
                    leading: const Icon(
                      Icons.schedule,
                      color: Colors.orange,
                      size: 20,
                    ),
                    title: Text(
                      '早退 ${record.earlyLeaveMinutes} 分鐘',
                      style: const TextStyle(color: Colors.orange, fontSize: 13),
                    ),
                  ),
                // 自動計算加班時數
                if (record.overtimeHours != null && record.overtimeHours! > 0)
                  ListTile(
                    dense: true,
                    leading: const Icon(
                      Icons.more_time,
                      color: Colors.deepOrange,
                      size: 20,
                    ),
                    title: Text(
                      '延伸加班 ${record.overtimeHours!.toStringAsFixed(0)} 小時（自動計算）',
                      style: const TextStyle(color: Colors.deepOrange, fontSize: 13),
                    ),
                  ),
                // 當日假單
                if (record.leaves.isNotEmpty) ...[
                  const Divider(),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 4, 16, 4),
                    child: Text(
                      '當日假單',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: Colors.blueGrey,
                      ),
                    ),
                  ),
                  ...record.leaves.map(_buildLeaveCard),
                ],
                // 當日加班申請單
                if (dateOvertimes.isNotEmpty) ...[
                  const Divider(),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 4, 16, 4),
                    child: Text(
                      '加班申請',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: Colors.blueGrey,
                      ),
                    ),
                  ),
                  ...dateOvertimes.map(_buildOvertimeCard),
                ],
                // 當日補卡申請
                if (dateMakeups.isNotEmpty) ...[
                  const Divider(),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(16, 4, 16, 4),
                    child: Text(
                      '補卡申請',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: Colors.blueGrey,
                      ),
                    ),
                  ),
                  ...dateMakeups.map(_buildMakeupCard),
                ],
                if (record.isRemote) ...[
                  const ListTile(
                    leading: Icon(Icons.work_off, color: Colors.blue),
                    title: Text('外勤打卡'),
                    trailing: Icon(Icons.check, color: Colors.blue),
                  ),
                  if (record.photoUrl != null ||
                      record.clockOutPhotoUrl != null)
                    Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 16,
                        vertical: 8,
                      ),
                      child: Row(
                        children: [
                          if (record.photoUrl != null)
                            Expanded(
                              child: _buildPhotoTile('上班', record.photoUrl!),
                            ),
                          if (record.photoUrl != null &&
                              record.clockOutPhotoUrl != null)
                            const SizedBox(width: 8),
                          if (record.clockOutPhotoUrl != null)
                            Expanded(
                              child: _buildPhotoTile(
                                '下班',
                                record.clockOutPhotoUrl!,
                              ),
                            ),
                        ],
                      ),
                    ),
                ],
                // 異常日快速補卡按鈕
                if (_isAnomaly(record.status) ||
                    record.clockIn == null ||
                    record.clockOut == null) ...[
                  const Divider(),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
                    child: SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        icon: const Icon(Icons.fingerprint),
                        label: const Text('申請補卡'),
                        onPressed: () {
                          final dateStr = _formatDateKey(_selectedDay!);
                          // 判斷是補上班卡還是下班卡
                          final type = record.clockIn == null
                              ? 'clock_in'
                              : 'clock_out';
                          context.go(
                            '/requests/makeup/new?date=$dateStr&type=$type',
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ] else ...[
                if (dateLeaves.isEmpty && dateOvertimes.isEmpty && dateMakeups.isEmpty)
                  const Center(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        '本日無打卡紀錄',
                        style: TextStyle(color: Colors.grey),
                      ),
                    ),
                  ),
                if (dateLeaves.isNotEmpty) ...[
                  const Padding(
                    padding: EdgeInsets.fromLTRB(4, 4, 4, 4),
                    child: Text(
                      '當日假單',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: Colors.blueGrey,
                      ),
                    ),
                  ),
                  ...dateLeaves.map(_buildLeaveCard),
                ],
                if (dateOvertimes.isNotEmpty) ...[
                  if (dateLeaves.isNotEmpty) const Divider(),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(4, 4, 4, 4),
                    child: Text(
                      '加班申請',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: Colors.blueGrey,
                      ),
                    ),
                  ),
                  ...dateOvertimes.map(_buildOvertimeCard),
                ],
                if (dateMakeups.isNotEmpty) ...[
                  if (dateLeaves.isNotEmpty || dateOvertimes.isNotEmpty) const Divider(),
                  const Padding(
                    padding: EdgeInsets.fromLTRB(4, 4, 4, 4),
                    child: Text(
                      '補卡申請',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 13,
                        color: Colors.blueGrey,
                      ),
                    ),
                  ),
                  ...dateMakeups.map(_buildMakeupCard),
                ],
              ],
            ],
          ),
        ),
      ),
    );
  }
}
