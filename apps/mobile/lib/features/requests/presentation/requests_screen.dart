// lib/features/requests/presentation/requests_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/leave_request.dart';
import '../../../core/models/overtime_request.dart';
import '../../../core/models/makeup_request.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/error_retry.dart';
import '../requests_api.dart';
import 'leave_balance_card.dart';

class RequestsScreen extends ConsumerWidget {
  const RequestsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final year = ref.watch(selectedRequestYearProvider);
    final currentYear = DateTime.now().year;

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('申請單'),
          actions: [
            IconButton(
              icon: const Icon(Icons.chevron_left),
              tooltip: '上一年',
              onPressed: year > currentYear - 4
                  ? () => ref
                      .read(selectedRequestYearProvider.notifier)
                      .setYear(year - 1)
                  : null,
            ),
            GestureDetector(
              onTap: () => ref
                  .read(selectedRequestYearProvider.notifier)
                  .setYear(currentYear),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: 14),
                child: Text(
                  '$year 年',
                  style: Theme.of(context).textTheme.titleMedium,
                ),
              ),
            ),
            IconButton(
              icon: const Icon(Icons.chevron_right),
              tooltip: '下一年',
              onPressed: year < currentYear
                  ? () => ref
                      .read(selectedRequestYearProvider.notifier)
                      .setYear(year + 1)
                  : null,
            ),
          ],
          bottom: const TabBar(
            tabs: [
              Tab(text: '請假'),
              Tab(text: '加班'),
              Tab(text: '補卡'),
            ],
          ),
        ),
        body: TabBarView(
          children: [
            _LeaveTab(year: year),
            _OvertimeTab(year: year),
            _MakeupTab(year: year),
          ],
        ),
        floatingActionButton: Builder(
          builder: (context) {
            return FloatingActionButton(
              onPressed: () {
                final tabIndex = DefaultTabController.of(context).index;
                switch (tabIndex) {
                  case 0:
                    context.go('/requests/leave/new');
                  case 1:
                    context.go('/requests/overtime/new');
                  case 2:
                    context.go('/requests/makeup/new');
                }
              },
              child: const Icon(Icons.add),
            );
          },
        ),
      ),
    );
  }
}

// ── 請假 Tab ──

class _LeaveTab extends ConsumerWidget {
  const _LeaveTab({required this.year});
  final int year;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncValue = ref.watch(leaveRequestsProvider(year));
    return asyncValue.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => ErrorRetry(
        message: '載入失敗：${_extractError(e)}',
        onRetry: () => ref.invalidate(leaveRequestsProvider(year)),
      ),
      data: (list) {
        return RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(leaveRequestsProvider(year));
            ref.invalidate(leaveBalancesProvider);
          },
          child: ListView.builder(
            padding: const EdgeInsets.only(bottom: 16),
            itemCount: list.length + 1, // +1 for balance card
            itemBuilder: (context, index) {
              if (index == 0) {
                return const LeaveBalanceCard();
              }
              final request = list[index - 1];
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: _LeaveCard(
                  request: request,
                  onTap: () => context.go('/requests/leave/${request.id}'),
                ),
              );
            },
          ),
        );
      },
    );
  }
}

class _LeaveCard extends StatelessWidget {
  const _LeaveCard({required this.request, required this.onTap});
  final LeaveRequest request;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final dateRange = request.startDate == request.endDate
        ? request.startDate
        : '${request.startDate} ~ ${request.endDate}';
    final hoursText = request.hours % 1 == 0
        ? '${request.hours.toInt()} 小時'
        : '${request.hours} 小時';

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    request.leaveTypeName ?? '請假',
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.w600),
                  ),
                  const Spacer(),
                  StatusBadge(status: request.overallStatus),
                ],
              ),
              const SizedBox(height: 8),
              Text(dateRange,
                  style: TextStyle(color: Colors.grey[600], fontSize: 14)),
              const SizedBox(height: 4),
              Text(hoursText,
                  style: TextStyle(color: Colors.grey[500], fontSize: 13)),
              if (request.reason != null && request.reason!.isNotEmpty) ...[
                const SizedBox(height: 4),
                Text(
                  request.reason!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: Colors.grey[500], fontSize: 13),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

// ── 加班 Tab ──

class _OvertimeTab extends ConsumerWidget {
  const _OvertimeTab({required this.year});
  final int year;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncValue = ref.watch(overtimeRequestsProvider(year));
    return asyncValue.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => ErrorRetry(
        message: '載入失敗：${_extractError(e)}',
        onRetry: () => ref.invalidate(overtimeRequestsProvider(year)),
      ),
      data: (list) {
        if (list.isEmpty) {
          return EmptyState(message: '$year 年沒有加班申請紀錄');
        }
        return RefreshIndicator(
          onRefresh: () async => ref.invalidate(overtimeRequestsProvider(year)),
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: list.length,
            itemBuilder: (context, index) => _OvertimeCard(
              request: list[index],
              onTap: () =>
                  context.go('/requests/overtime/${list[index].id}'),
            ),
          ),
        );
      },
    );
  }
}

class _OvertimeCard extends StatelessWidget {
  const _OvertimeCard({required this.request, required this.onTap});
  final OvertimeRequest request;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final hoursText = request.hours % 1 == 0
        ? '${request.hours.toInt()} 小時'
        : '${request.hours} 小時';

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    '${request.overtimeTypeLabel}加班',
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.w600),
                  ),
                  const Spacer(),
                  StatusBadge(status: request.overallStatus),
                ],
              ),
              const SizedBox(height: 8),
              Text(request.date,
                  style: TextStyle(color: Colors.grey[600], fontSize: 14)),
              const SizedBox(height: 4),
              Text('${request.startTime} ~ ${request.endTime}（$hoursText）',
                  style: TextStyle(color: Colors.grey[500], fontSize: 13)),
            ],
          ),
        ),
      ),
    );
  }
}

// ── 補卡 Tab ──

class _MakeupTab extends ConsumerWidget {
  const _MakeupTab({required this.year});
  final int year;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncValue = ref.watch(makeupRequestsProvider(year));
    return asyncValue.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => ErrorRetry(
        message: '載入失敗：${_extractError(e)}',
        onRetry: () => ref.invalidate(makeupRequestsProvider(year)),
      ),
      data: (list) {
        if (list.isEmpty) {
          return EmptyState(message: '$year 年沒有補卡申請紀錄');
        }
        return RefreshIndicator(
          onRefresh: () async => ref.invalidate(makeupRequestsProvider(year)),
          child: ListView.builder(
            padding: const EdgeInsets.all(16),
            itemCount: list.length,
            itemBuilder: (context, index) => _MakeupCard(
              request: list[index],
              onTap: () =>
                  context.go('/requests/makeup/${list[index].id}'),
            ),
          ),
        );
      },
    );
  }
}

class _MakeupCard extends StatelessWidget {
  const _MakeupCard({required this.request, required this.onTap});
  final MakeupRequest request;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(12),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text(
                    '補${request.typeLabel}',
                    style: const TextStyle(
                        fontSize: 16, fontWeight: FontWeight.w600),
                  ),
                  const Spacer(),
                  StatusBadge(status: request.overallStatus),
                ],
              ),
              const SizedBox(height: 8),
              Text(request.date,
                  style: TextStyle(color: Colors.grey[600], fontSize: 14)),
              const SizedBox(height: 4),
              Text('補卡時間：${request.makeupTime}',
                  style: TextStyle(color: Colors.grey[500], fontSize: 13)),
            ],
          ),
        ),
      ),
    );
  }
}

/// 從 DioException 或一般例外提取錯誤訊息
String _extractError(Object e) {
  if (e is Exception) {
    return e.toString().replaceFirst('Exception: ', '');
  }
  return '$e';
}
