import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:network_info_plus/network_info_plus.dart';

import '../../features/auth/social_auth_exception.dart';
import '../config/app_config.dart';

/// 把 App 端登入錯誤（含環境資訊）回傳給 API，寫進 Azure / Render 的 log。
///
/// 全程 best-effort：失敗就吞掉，不能讓「回報錯誤」這件事再產生新錯誤
/// 干擾使用者。我們連登入都已經失敗了，使用者唯一在乎的是知道為什麼。
class LoginErrorReporter {
  LoginErrorReporter({Dio? dio}) : _dio = dio ?? Dio();

  final Dio _dio;
  final DeviceInfoPlugin _deviceInfo = DeviceInfoPlugin();

  Future<void> report(SocialAuthException error) async {
    // 使用者主動取消不需上報
    if (error.userCancelled) return;

    try {
      final env = await _collectEnvironment();
      await _dio
          .post(
            '${AppConfig.apiBaseUrl}/auth/login-error',
            data: {
              'provider': error.provider,
              'stage': error.stage.name,
              'message': error.technicalDetails,
              if (error.code != null) 'code': error.code,
              if (error.httpStatus != null) 'httpStatus': error.httpStatus,
              ...env,
              'occurredAt': DateTime.now().toUtc().toIso8601String(),
            },
            options: Options(
              sendTimeout: const Duration(seconds: 5),
              receiveTimeout: const Duration(seconds: 5),
            ),
          )
          .timeout(const Duration(seconds: 6));
    } catch (_) {
      // 連回報都失敗：吞掉。常見情境是客戶網路完全斷線。
    }
  }

  Future<Map<String, dynamic>> _collectEnvironment() async {
    final result = <String, dynamic>{};

    // 平台 / OS / 裝置型號
    try {
      switch (defaultTargetPlatform) {
        case TargetPlatform.iOS:
          final info = await _deviceInfo.iosInfo;
          result['platform'] = 'ios';
          result['osVersion'] = info.systemVersion;
          result['deviceModel'] = info.utsname.machine;
          break;
        case TargetPlatform.android:
          final info = await _deviceInfo.androidInfo;
          result['platform'] = 'android';
          result['osVersion'] = 'Android ${info.version.release} (SDK ${info.version.sdkInt})';
          result['deviceModel'] = '${info.manufacturer} ${info.model}';
          break;
        default:
          result['platform'] = 'web';
      }
    } catch (_) {/* 取不到就算了 */}

    // 網路類型
    try {
      final results = await Connectivity().checkConnectivity();
      result['networkType'] = _mapNetwork(results);
    } catch (_) {/* 略 */}

    // Wi-Fi SSID（如果是 Wi-Fi）
    if (result['networkType'] == 'wifi') {
      try {
        final ssid = await NetworkInfo().getWifiName();
        if (ssid != null && ssid.isNotEmpty) {
          result['wifiSsid'] = ssid.replaceAll('"', '');
        }
      } catch (_) {/* iOS 需要定位權限才拿得到，常常拿不到 */}
    }

    return result;
  }

  String _mapNetwork(List<ConnectivityResult> results) {
    if (results.contains(ConnectivityResult.wifi)) return 'wifi';
    if (results.contains(ConnectivityResult.mobile)) return 'mobile';
    if (results.contains(ConnectivityResult.none)) return 'none';
    return 'other';
  }
}

final loginErrorReporterProvider = Provider<LoginErrorReporter>(
  (ref) => LoginErrorReporter(),
);
