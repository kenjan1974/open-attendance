// lib/features/notifications/presentation/notifications_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_slidable/flutter_slidable.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/notification_item.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/error_retry.dart';
import '../notifications_api.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncValue = ref.watch(notificationsProvider);
    final month = ref.watch(notificationMonthProvider);

    return Scaffold(
      appBar: AppBar(
        title: _MonthSwitcher(
          month: month,
          onPrev: () =>
              ref.read(notificationMonthProvider.notifier).goPrevious(),
          onNext: month.isCurrentMonth
              ? null
              : () => ref.read(notificationMonthProvider.notifier).goNext(),
        ),
        actions: [
          asyncValue.whenOrNull(
                data: (list) {
                  final hasUnread = list.any((n) => !n.isRead);
                  if (!hasUnread) return null;
                  return TextButton(
                    onPressed: () async {
                      await ref.read(notificationsServiceProvider).markAllRead();
                      ref.invalidate(notificationsProvider);
                      ref.invalidate(unreadCountProvider);
                    },
                    child: const Text('全部已讀'),
                  );
                },
              ) ??
              const SizedBox.shrink(),
        ],
      ),
      body: asyncValue.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (e, _) => ErrorRetry(
          message: '載入失敗：$e',
          onRetry: () => ref.invalidate(notificationsProvider),
        ),
        data: (list) {
          if (list.isEmpty) {
            return RefreshIndicator(
              onRefresh: () async {
                ref.invalidate(notificationsProvider);
                ref.invalidate(unreadCountProvider);
              },
              child: ListView(
                children: const [
                  SizedBox(height: 120),
                  EmptyState(
                    message: '本月沒有通知',
                    icon: Icons.notifications_none,
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async {
              ref.invalidate(notificationsProvider);
              ref.invalidate(unreadCountProvider);
            },
            child: SlidableAutoCloseBehavior(
              child: ListView.separated(
                itemCount: list.length,
                separatorBuilder: (_, _) =>
                    const Divider(height: 1, indent: 56),
                itemBuilder: (context, index) =>
                    _NotificationTile(item: list[index]),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _MonthSwitcher extends StatelessWidget {
  const _MonthSwitcher({
    required this.month,
    required this.onPrev,
    required this.onNext,
  });

  final NotificationMonth month;
  final VoidCallback onPrev;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          icon: const Icon(Icons.chevron_left),
          onPressed: onPrev,
          tooltip: '上個月',
        ),
        Text(
          '${month.year} 年 ${month.month} 月',
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
        ),
        IconButton(
          icon: const Icon(Icons.chevron_right),
          onPressed: onNext,
          tooltip: '下個月',
        ),
      ],
    );
  }
}

class _NotificationTile extends ConsumerWidget {
  const _NotificationTile({required this.item});
  final NotificationItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final theme = Theme.of(context);
    final unreadBg = theme.colorScheme.primaryContainer.withValues(alpha: 0.25);

    return Slidable(
      key: ValueKey(item.id),
      groupTag: 'notifications',
      endActionPane: ActionPane(
        motion: const BehindMotion(),
        extentRatio: 0.25,
        children: [
          SlidableAction(
            onPressed: (_) => _confirmAndDelete(context, ref),
            backgroundColor: Colors.red,
            foregroundColor: Colors.white,
            icon: Icons.delete_outline,
            label: '刪除',
          ),
        ],
      ),
      child: InkWell(
        onTap: () async {
          if (!item.isRead) {
            await ref.read(notificationsServiceProvider).markAsRead(item.id);
            ref.invalidate(notificationsProvider);
            ref.invalidate(unreadCountProvider);
          }
          if (context.mounted && item.targetRoute != null) {
            context.push(item.targetRoute!);
          }
        },
        child: Container(
          color: item.isRead ? null : unreadBg,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: _iconBgColor(item),
                  shape: BoxShape.circle,
                ),
                child: Icon(_iconData(item), size: 20, color: Colors.white),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            item.displayTitle,
                            style: TextStyle(
                              fontWeight: item.isRead
                                  ? FontWeight.normal
                                  : FontWeight.w600,
                            ),
                          ),
                        ),
                        if (!item.isRead)
                          Container(
                            width: 8,
                            height: 8,
                            decoration: const BoxDecoration(
                              color: Colors.blue,
                              shape: BoxShape.circle,
                            ),
                          ),
                      ],
                    ),
                    if (item.contentSummary != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        item.contentSummary!,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                            color: Colors.grey, fontSize: 13),
                      ),
                    ],
                    const SizedBox(height: 4),
                    Text(
                      _formatTime(item.sentAt),
                      style:
                          const TextStyle(color: Colors.grey, fontSize: 12),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _confirmAndDelete(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('刪除通知'),
        content: const Text('確定要刪除這則通知嗎？'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('取消'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: TextButton.styleFrom(foregroundColor: Colors.red),
            child: const Text('刪除'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await ref.read(notificationsServiceProvider).delete(item.id);
    ref.invalidate(notificationsProvider);
    ref.invalidate(unreadCountProvider);
  }

  Color _iconBgColor(NotificationItem item) {
    final mt = item.messageType;
    if (mt.contains('approved')) return const Color(0xFF43A047);
    if (mt.contains('rejected')) return const Color(0xFFE53935);
    if (mt.contains('cancelled')) return const Color(0xFFFF7043);
    final ref = item.referenceType ?? '';
    if (ref.contains('leave') || mt.contains('leave')) return const Color(0xFF00897B);
    if (ref.contains('overtime') || mt.contains('overtime')) return const Color(0xFF8E24AA);
    if (ref.contains('makeup') || mt.contains('makeup')) return const Color(0xFF3949AB);
    if (mt.contains('anomaly') || mt.contains('reminder')) return const Color(0xFFFB8C00);
    if (mt.contains('remote_clock')) return const Color(0xFF00ACC1);
    return const Color(0xFF1E88E5);
  }

  IconData _iconData(NotificationItem item) {
    final ref = item.referenceType ?? '';
    final mt = item.messageType;
    if (ref.contains('leave') || mt.contains('leave')) return Icons.beach_access;
    if (ref.contains('overtime') || mt.contains('overtime')) return Icons.more_time;
    if (ref.contains('makeup') || mt.contains('makeup')) return Icons.fingerprint;
    if (mt.contains('anomaly')) return Icons.warning_amber;
    if (mt.contains('remote_clock')) return Icons.location_on;
    if (mt.contains('reminder')) return Icons.alarm;
    return Icons.notifications;
  }

  String _formatTime(DateTime dt) {
    final now = DateTime.now();
    final diff = now.difference(dt);
    if (diff.inMinutes < 60) return '${diff.inMinutes} 分鐘前';
    if (diff.inHours < 24) return '${diff.inHours} 小時前';
    if (diff.inDays < 7) return '${diff.inDays} 天前';
    return '${dt.month}/${dt.day}';
  }
}
