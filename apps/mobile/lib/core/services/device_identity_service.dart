import 'package:android_id/android_id.dart';
import 'package:device_info_plus/device_info_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class DeviceIdentity {
  const DeviceIdentity({required this.id, required this.platform, this.model});

  final String id;
  final String platform;
  final String? model;
}

class DeviceIdentityException implements Exception {
  const DeviceIdentityException(this.message);

  final String message;

  @override
  String toString() => message;
}

class DeviceIdentityService {
  DeviceIdentityService({DeviceInfoPlugin? deviceInfo, AndroidId? androidId})
    : _deviceInfo = deviceInfo ?? DeviceInfoPlugin(),
      _androidId = androidId ?? const AndroidId();

  final DeviceInfoPlugin _deviceInfo;
  final AndroidId _androidId;

  Future<DeviceIdentity> getIdentity() async {
    if (kIsWeb) {
      throw const DeviceIdentityException('網頁版不支援手機打卡裝置識別');
    }

    try {
      switch (defaultTargetPlatform) {
        case TargetPlatform.android:
          return _androidIdentity();
        case TargetPlatform.iOS:
          return _iosIdentity();
        case TargetPlatform.fuchsia:
        case TargetPlatform.linux:
        case TargetPlatform.macOS:
        case TargetPlatform.windows:
          throw const DeviceIdentityException('此平台不支援手機打卡裝置識別');
      }
    } on DeviceIdentityException {
      rethrow;
    } catch (_) {
      throw const DeviceIdentityException('無法取得裝置識別，請重新開啟 App 或聯絡管理員');
    }
  }

  Future<DeviceIdentity> _androidIdentity() async {
    final androidId = await _androidId.getId();
    if (androidId == null || androidId.isEmpty) {
      throw const DeviceIdentityException('無法取得裝置識別，請重新開啟 App 或聯絡管理員');
    }

    final info = await _deviceInfo.androidInfo;
    return DeviceIdentity(
      id: androidId,
      platform: 'android',
      model: _compactModel([info.manufacturer, info.model]),
    );
  }

  Future<DeviceIdentity> _iosIdentity() async {
    final info = await _deviceInfo.iosInfo;
    final identifier = info.identifierForVendor;
    if (identifier == null || identifier.isEmpty) {
      throw const DeviceIdentityException('無法取得裝置識別，請重新開啟 App 或聯絡管理員');
    }

    return DeviceIdentity(
      id: identifier,
      platform: 'ios',
      model: _compactModel([info.model, info.utsname.machine]),
    );
  }

  String? _compactModel(List<String?> parts) {
    final model = parts
        .whereType<String>()
        .map((part) => part.trim())
        .where((part) => part.isNotEmpty)
        .join(' ');
    return model.isEmpty ? null : model;
  }
}

final deviceIdentityServiceProvider = Provider<DeviceIdentityService>(
  (ref) => DeviceIdentityService(),
);
