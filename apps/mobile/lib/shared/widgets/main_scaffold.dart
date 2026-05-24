// lib/shared/widgets/main_scaffold.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/services/fcm_service.dart';
import '../../features/notifications/notifications_api.dart';

class MainScaffold extends ConsumerWidget {
  const MainScaffold({required this.navigationShell, super.key});
  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // FCM 點擊後的 deep link 路由消費
    ref.listen<String?>(pendingRouteProvider, (_, route) {
      if (route != null && context.mounted) {
        ref.read(pendingRouteProvider.notifier).setRoute(null);
        context.push(route);
      }
    });

    final unreadCount = ref
        .watch(unreadCountProvider)
        .when(
          data: (v) => v,
          loading: () => 0,
          error: (error, stackTrace) => 0,
        );

    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: BottomNavigationBar(
        type: BottomNavigationBarType.fixed,
        currentIndex: navigationShell.currentIndex,
        onTap: (index) => navigationShell.goBranch(
          index,
          initialLocation: index == navigationShell.currentIndex,
        ),
        items: [
          const BottomNavigationBarItem(
            icon: Icon(Icons.fingerprint),
            label: '打卡',
          ),
          const BottomNavigationBarItem(
            icon: Icon(Icons.assignment),
            label: '申請單',
          ),
          const BottomNavigationBarItem(
            icon: Icon(Icons.calendar_month),
            label: '出勤紀錄',
          ),
          BottomNavigationBarItem(
            icon: unreadCount > 0
                ? Badge(
                    label: Text(unreadCount > 99 ? '99+' : '$unreadCount'),
                    child: const Icon(Icons.notifications_outlined),
                  )
                : const Icon(Icons.notifications_outlined),
            label: '通知',
          ),
          const BottomNavigationBarItem(icon: Icon(Icons.person), label: '個人'),
        ],
      ),
    );
  }
}
