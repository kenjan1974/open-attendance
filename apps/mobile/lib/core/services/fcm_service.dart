// lib/core/services/fcm_service.dart
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import '../network/dio_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'app_logger.dart';

/// FCM 點擊後的待跳轉路由狀態
class PendingRouteNotifier extends Notifier<String?> {
  @override
  String? build() => null;

  void setRoute(String? route) => state = route;
}

final pendingRouteProvider = NotifierProvider<PendingRouteNotifier, String?>(
  PendingRouteNotifier.new,
);

/// 背景訊息 handler（必須是 top-level function）
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  AppLogger.info('FCM', '背景訊息: ${message.messageId}');
}

class FcmService {
  FcmService(this._ref);
  final Ref _ref;
  bool _isInitialized = false;
  Future<void>? _initializing;

  static final _localNotifications = FlutterLocalNotificationsPlugin();
  static const _channelId = 'attendance_notifications';
  static const _channelName = '差勤通知';

  /// 初始化 FCM，呼叫時機：登入成功後
  Future<void> init() {
    if (_isInitialized) return Future.value();
    if (_initializing != null) return _initializing!;

    final future = _initInternal();
    _initializing = future;
    return future;
  }

  Future<void> _initInternal() async {
    try {
      FirebaseMessaging.onBackgroundMessage(
        _firebaseMessagingBackgroundHandler,
      );

      final settings = await FirebaseMessaging.instance.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );
      AppLogger.info('FCM', '通知權限: ${settings.authorizationStatus}');

      await _setupLocalNotifications();

      // 前景訊息 → 顯示本地通知橫幅
      FirebaseMessaging.onMessage.listen(_handleForegroundMessage);

      // 背景點擊 → 更新 pendingRouteProvider
      FirebaseMessaging.onMessageOpenedApp.listen((message) {
        final route = _routeFromData(message.data);
        if (route != null) {
          _ref.read(pendingRouteProvider.notifier).setRoute(route);
        }
      });

      // App 從終止狀態被點擊通知開啟
      final initial = await FirebaseMessaging.instance.getInitialMessage();
      if (initial != null) {
        final route = _routeFromData(initial.data);
        if (route != null) {
          _ref.read(pendingRouteProvider.notifier).setRoute(route);
        }
      }

      final token = await getToken();
      if (token != null) await registerToken(token);

      FirebaseMessaging.instance.onTokenRefresh.listen(registerToken);
      _isInitialized = true;
    } finally {
      _initializing = null;
    }
  }

  Future<String?> getToken() async {
    try {
      // iOS 需等 APNs token 就緒才能取得 FCM token
      if (defaultTargetPlatform == TargetPlatform.iOS) {
        for (var i = 0; i < 5; i++) {
          final apns = await FirebaseMessaging.instance.getAPNSToken();
          if (apns != null) break;
          await Future.delayed(const Duration(seconds: 2));
        }
      }
      return await FirebaseMessaging.instance.getToken();
    } catch (e) {
      AppLogger.error('FCM', '取得 token 失敗', e);
      return null;
    }
  }

  Future<void> registerToken(String token) async {
    try {
      final dio = _ref.read(authenticatedDioProvider);
      await dio.post(
        '/auth/device',
        data: {
          'deviceToken': token,
          'platform': defaultTargetPlatform == TargetPlatform.iOS
              ? 'ios'
              : 'android',
        },
      );
      AppLogger.info('FCM', 'token 已送出後端');
    } catch (e) {
      AppLogger.error('FCM', '送出 token 失敗', e);
    }
  }

  Future<void> deregisterToken() async {
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token == null) return;
      final dio = _ref.read(authenticatedDioProvider);
      await dio.delete('/auth/device', data: {'deviceToken': token});
      AppLogger.info('FCM', 'token 已登出');
    } catch (e) {
      AppLogger.error('FCM', '登出 token 失敗', e);
    }
  }

  void reset() {
    _isInitialized = false;
    _initializing = null;
  }

  void _handleForegroundMessage(RemoteMessage message) {
    final notification = message.notification;
    if (notification == null) return;

    final route = _routeFromData(message.data);

    _localNotifications.show(
      id: notification.hashCode,
      title: notification.title,
      body: notification.body,
      notificationDetails: NotificationDetails(
        android: AndroidNotificationDetails(
          _channelId,
          _channelName,
          importance: Importance.high,
          priority: Priority.high,
          icon: '@mipmap/ic_launcher',
        ),
        iOS: const DarwinNotificationDetails(
          presentAlert: true,
          presentBadge: true,
          presentSound: true,
        ),
      ),
      payload: route,
    );
  }

  Future<void> _setupLocalNotifications() async {
    const initSettings = InitializationSettings(
      android: AndroidInitializationSettings('@mipmap/ic_launcher'),
      iOS: DarwinInitializationSettings(),
    );
    await _localNotifications.initialize(
      settings: initSettings,
      onDidReceiveNotificationResponse: (response) {
        // 前景本地通知被點擊 → 跳轉
        if (response.payload != null) {
          _ref.read(pendingRouteProvider.notifier).setRoute(response.payload);
        }
      },
    );

    const channel = AndroidNotificationChannel(
      _channelId,
      _channelName,
      importance: Importance.high,
    );
    await _localNotifications
        .resolvePlatformSpecificImplementation<
          AndroidFlutterLocalNotificationsPlugin
        >()
        ?.createNotificationChannel(channel);
  }

  /// 從 FCM data payload 解析目標路由
  String? _routeFromData(Map<String, dynamic> data) {
    final referenceType = data['referenceType'] as String?;
    final referenceId = data['referenceId'] as String?;
    final messageType = data['messageType'] as String?;

    if (referenceId == null || referenceId.isEmpty) return null;
    if (referenceType != 'leave' &&
        referenceType != 'overtime' &&
        referenceType != 'makeup') {
      return null;
    }

    if (messageType == 'approval_request') {
      return '/approvals/$referenceType/$referenceId';
    }
    return '/requests/$referenceType/$referenceId';
  }
}

final fcmServiceProvider = Provider<FcmService>((ref) => FcmService(ref));
