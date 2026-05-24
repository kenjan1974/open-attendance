// lib/router/app_router.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../features/auth/auth_notifier.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/auth/presentation/line_bind_screen.dart';
import '../features/auth/presentation/social_bind_screen.dart';
import '../features/clock_in/presentation/checkin_screen.dart';
import '../features/attendance/presentation/attendance_calendar_screen.dart';
import '../features/attendance/presentation/monthly_report_screen.dart';
import '../features/profile/presentation/profile_screen.dart';
import '../features/requests/presentation/requests_screen.dart';
import '../features/requests/presentation/request_detail_screen.dart';
import '../features/requests/presentation/leave_request_form_screen.dart';
import '../features/requests/presentation/overtime_request_form_screen.dart';
import '../features/requests/presentation/makeup_request_form_screen.dart';
import '../features/notifications/presentation/notifications_screen.dart';
import '../features/approvals/presentation/approval_center_screen.dart';
import '../features/approvals/presentation/approval_detail_screen.dart';
import '../shared/widgets/main_scaffold.dart';

/// Riverpod 的 GoRouter refreshListenable 橋接器
class RouterNotifier extends ChangeNotifier {
  RouterNotifier(this._ref) {
    _ref.listen<AuthState>(authProvider, (_, _) => notifyListeners());
  }
  final Ref _ref;

  String? redirect(BuildContext context, GoRouterState state) {
    final authState = _ref.read(authProvider);
    if (authState.isChecking) return null; // 等初始化完成

    final isLoggedIn = authState.isLoggedIn;
    final onLoginPath =
        state.matchedLocation == '/login' ||
        state.matchedLocation.startsWith('/line-bind') ||
        state.matchedLocation.startsWith('/social-bind');

    if (!isLoggedIn && !onLoginPath) return '/login';
    if (isLoggedIn && state.matchedLocation == '/login') return '/home';
    return null;
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final notifier = RouterNotifier(ref);
  return GoRouter(
    initialLocation: '/home',
    refreshListenable: notifier,
    redirect: notifier.redirect,
    routes: [
      GoRoute(path: '/login', builder: (_, _) => const LoginScreen()),
      GoRoute(
        path: '/line-bind',
        builder: (context, state) {
          final token = state.extra;
          if (token is! String || token.isEmpty) return const LoginScreen();
          return LineBindScreen(tempToken: token);
        },
      ),
      GoRoute(
        path: '/social-bind',
        builder: (context, state) {
          final extra = state.extra;
          if (extra is! Map) return const LoginScreen();
          final provider = extra['provider'];
          final tempToken = extra['tempToken'];
          if (provider is! String ||
              tempToken is! String ||
              tempToken.isEmpty ||
              (provider != 'google' && provider != 'apple')) {
            return const LoginScreen();
          }
          return SocialBindScreen(provider: provider, tempToken: tempToken);
        },
      ),
      // 簽核中心（不在 bottom nav，由個人頁入口進入）
      GoRoute(
        path: '/approvals',
        builder: (_, _) => const ApprovalCenterScreen(),
        routes: [
          GoRoute(
            path: ':type/:id',
            builder: (_, state) => ApprovalDetailScreen(
              type: state.pathParameters['type']!,
              id: state.pathParameters['id']!,
            ),
          ),
        ],
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            MainScaffold(navigationShell: navigationShell),
        branches: [
          // Tab 0: 打卡
          StatefulShellBranch(
            routes: [
              GoRoute(path: '/home', builder: (_, _) => const CheckinScreen()),
            ],
          ),
          // Tab 1: 申請單
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/requests',
                builder: (_, _) => const RequestsScreen(),
                routes: [
                  GoRoute(
                    path: 'leave/new',
                    builder: (_, _) => const LeaveRequestFormScreen(),
                  ),
                  GoRoute(
                    path: 'overtime/new',
                    builder: (_, _) => const OvertimeRequestFormScreen(),
                  ),
                  GoRoute(
                    path: 'makeup/new',
                    builder: (_, state) => MakeupRequestFormScreen(
                      initialDate: state.uri.queryParameters['date'],
                      initialType: state.uri.queryParameters['type'],
                    ),
                  ),
                  GoRoute(
                    path: ':type/:id',
                    builder: (_, state) => RequestDetailScreen(
                      type: state.pathParameters['type']!,
                      id: state.pathParameters['id']!,
                    ),
                  ),
                ],
              ),
            ],
          ),
          // Tab 2: 出勤紀錄
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/calendar',
                builder: (_, _) => const AttendanceCalendarScreen(),
                routes: [
                  GoRoute(
                    path: 'report',
                    builder: (context, state) {
                      final extra = state.extra;
                      final pair = extra is (int, int) ? extra : null;
                      return MonthlyReportScreen(
                        initialYear: pair?.$1,
                        initialMonth: pair?.$2,
                      );
                    },
                  ),
                ],
              ),
            ],
          ),
          // Tab 3: 通知（Phase 5 佔位）
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/notifications',
                builder: (_, _) => const NotificationsScreen(),
              ),
            ],
          ),
          // Tab 4: 個人
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/profile',
                builder: (_, _) => const ProfileScreen(),
              ),
            ],
          ),
        ],
      ),
    ],
  );
});
