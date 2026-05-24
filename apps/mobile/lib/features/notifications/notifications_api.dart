// lib/features/notifications/notifications_api.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/notification_item.dart';
import '../../core/network/dio_client.dart';
import '../auth/auth_notifier.dart';

// ── 月份篩選 ──

class NotificationMonth {
  final int year;
  final int month;
  const NotificationMonth({required this.year, required this.month});

  NotificationMonth previous() {
    if (month == 1) return NotificationMonth(year: year - 1, month: 12);
    return NotificationMonth(year: year, month: month - 1);
  }

  NotificationMonth next() {
    if (month == 12) return NotificationMonth(year: year + 1, month: 1);
    return NotificationMonth(year: year, month: month + 1);
  }

  bool get isCurrentMonth {
    final now = DateTime.now();
    return year == now.year && month == now.month;
  }

  @override
  bool operator ==(Object other) =>
      other is NotificationMonth && other.year == year && other.month == month;

  @override
  int get hashCode => year * 100 + month;
}

class NotificationMonthNotifier extends Notifier<NotificationMonth> {
  @override
  NotificationMonth build() {
    final now = DateTime.now();
    return NotificationMonth(year: now.year, month: now.month);
  }

  void setMonth(NotificationMonth value) => state = value;
  void goPrevious() => state = state.previous();
  void goNext() => state = state.next();
}

final notificationMonthProvider =
    NotifierProvider<NotificationMonthNotifier, NotificationMonth>(
  NotificationMonthNotifier.new,
);

// ── Providers ──

// watch 登入員工 ID + 當前月份，切換時自動重新抓取
final notificationsProvider =
    FutureProvider<List<NotificationItem>>((ref) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final month = ref.watch(notificationMonthProvider);
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/notifications', queryParameters: {
    'year': month.year,
    'month': month.month,
    'limit': 500,
  });
  final list = res.data['data'] as List;
  return list
      .map((e) => NotificationItem.fromJson(e as Map<String, dynamic>))
      .toList();
});

final unreadCountProvider = FutureProvider<int>((ref) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return 0;
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/notifications/unread-count');
  return res.data['data']['count'] as int? ??
      res.data['count'] as int? ??
      0;
});

// ── Service ──

class NotificationsApiService {
  NotificationsApiService(this._dio);
  final Dio _dio;

  Future<void> markAsRead(String id) async {
    await _dio.put('/notifications/$id/read');
  }

  Future<void> markAllRead() async {
    await _dio.put('/notifications/read-all');
  }

  Future<void> delete(String id) async {
    await _dio.delete('/notifications/$id');
  }
}

final notificationsServiceProvider = Provider<NotificationsApiService>(
  (ref) => NotificationsApiService(ref.read(authenticatedDioProvider)),
);
