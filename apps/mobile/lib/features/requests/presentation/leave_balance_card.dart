// lib/features/requests/presentation/leave_balance_card.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/models/leave_balance.dart';
import '../requests_api.dart';

class LeaveBalanceCard extends ConsumerWidget {
  const LeaveBalanceCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final year = ref.watch(selectedRequestYearProvider);
    final balancesAsync = ref.watch(leaveBalancesProvider(year));
    final theme = Theme.of(context);

    return Card(
      margin: const EdgeInsets.fromLTRB(16, 16, 16, 8),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.event_available, color: theme.colorScheme.primary),
                const SizedBox(width: 8),
                Text('$year 年假期餘額', style: theme.textTheme.titleMedium),
              ],
            ),
            const SizedBox(height: 12),
            balancesAsync.when(
              loading: () => const Center(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
              error: (e, _) => Text('載入失敗：$e',
                  style: TextStyle(color: theme.colorScheme.error)),
              data: (balances) {
                if (balances.isEmpty) {
                  return const Padding(
                    padding: EdgeInsets.symmetric(vertical: 8),
                    child: Text('尚無假期餘額資料'),
                  );
                }
                return Column(
                  children: balances.map((b) => _BalanceRow(balance: b)).toList(),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _BalanceRow extends StatelessWidget {
  const _BalanceRow({required this.balance});
  final LeaveBalance balance;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final progress =
        balance.totalDays > 0 ? balance.usedDays / balance.totalDays : 0.0;
    final progressColor = progress > 0.8
        ? Colors.red
        : progress > 0.5
            ? Colors.orange
            : theme.colorScheme.primary;

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(balance.leaveTypeName ?? '未知假別',
                    style: theme.textTheme.bodyMedium),
              ),
              Text(
                '剩餘 ${_fmt(balance.remainingDays)} / ${_fmt(balance.totalDays)} 天',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: progress.clamp(0.0, 1.0),
              backgroundColor: theme.colorScheme.surfaceContainerHighest,
              color: progressColor,
              minHeight: 6,
            ),
          ),
        ],
      ),
    );
  }

  String _fmt(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toStringAsFixed(1);
}
