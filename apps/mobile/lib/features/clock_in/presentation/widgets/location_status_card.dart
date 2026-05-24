import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../../../../core/models/company_settings.dart';
import '../../application/location_eligibility_service.dart';
import '../widgets/debug_gps_info.dart';

class LocationStatusCard extends StatelessWidget {
  const LocationStatusCard({
    super.key,
    required this.isLoading,
    required this.companySettings,
    required this.position,
    required this.wifiSsid,
    required this.eligibility,
  });

  final bool isLoading;
  final AsyncValue<CompanySettings?> companySettings;
  final Position? position;
  final String? wifiSsid;
  final LocationEligibilityResult? eligibility;

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return Container(
        padding: const EdgeInsets.all(16),
        color: Colors.grey.shade100,
        child: const Row(
          children: [
            SizedBox(
              width: 16,
              height: 16,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            SizedBox(width: 8),
            Text('正在取得位置資訊...'),
          ],
        ),
      );
    }

    final style = _resolveStyle();
    return Container(
      padding: const EdgeInsets.all(16),
      color: style.backgroundColor,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(style.icon, color: style.iconColor),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  style.text,
                  style: TextStyle(
                    color: style.textColor,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
          if (kDebugMode) ...[
            const SizedBox(height: 8),
            companySettings.when(
              data: (settings) => DebugGpsInfo(
                settings: settings,
                position: position,
                wifiSsid: wifiSsid,
                eligibility: eligibility,
              ),
              loading: () =>
                  const Text('載入公司設定中...', style: TextStyle(fontSize: 11)),
              error: (e, _) => Text(
                '公司設定載入失敗: $e',
                style: const TextStyle(fontSize: 11, color: Colors.red),
              ),
            ),
          ],
        ],
      ),
    );
  }

  _StatusStyle _resolveStyle() {
    final result = eligibility;
    if (result == null) {
      return _StatusStyle(
        text: '無法取得公司設定（外勤模式）',
        textColor: Colors.orange.shade700,
        backgroundColor: Colors.orange.shade50,
        icon: Icons.location_off,
        iconColor: Colors.orange,
      );
    }

    if (result.wifiRequired) {
      if (!result.wifiEnabled) {
        return _StatusStyle(
          text: '未偵測到公司 Wi-Fi（外勤模式）',
          textColor: Colors.orange.shade700,
          backgroundColor: Colors.orange.shade50,
          icon: Icons.wifi_off,
          iconColor: Colors.orange,
        );
      }
      if (result.canClockInOffice) {
        return _StatusStyle(
          text: '在公司範圍 ✓（Wi-Fi + GPS 確認）',
          textColor: Colors.green.shade700,
          backgroundColor: Colors.green.shade50,
          icon: Icons.wifi,
          iconColor: Colors.green,
        );
      }
      if (result.ssidMatch && !result.gpsInFence) {
        return _StatusStyle(
          text: 'Wi-Fi 已連接，但不在公司 GPS 範圍（外勤模式）',
          textColor: Colors.orange.shade700,
          backgroundColor: Colors.orange.shade50,
          icon: Icons.location_off,
          iconColor: Colors.orange,
        );
      }
      if (!result.ssidMatch && result.gpsInFence) {
        return _StatusStyle(
          text: wifiSsid == null
              ? 'GPS 在範圍內，但無法讀取 Wi-Fi（外勤模式）'
              : 'GPS 在範圍內，但 Wi-Fi 不符（外勤模式）',
          textColor: Colors.orange.shade700,
          backgroundColor: Colors.orange.shade50,
          icon: Icons.wifi_find,
          iconColor: Colors.orange,
        );
      }
      return _StatusStyle(
        text: '未連接公司 Wi-Fi 且不在 GPS 範圍（外勤模式）',
        textColor: Colors.orange.shade700,
        backgroundColor: Colors.orange.shade50,
        icon: Icons.wifi_find,
        iconColor: Colors.orange,
      );
    }

    if (result.canClockInOffice) {
      return _StatusStyle(
        text: wifiSsid != null ? '已連接公司 Wi-Fi（$wifiSsid）✓' : '在公司範圍內 ✓',
        textColor: Colors.green.shade700,
        backgroundColor: Colors.green.shade50,
        icon: Icons.location_on,
        iconColor: Colors.green,
      );
    }

    return _StatusStyle(
      text: result.distanceMeters != null
          ? '距公司 ${result.distanceMeters!.toStringAsFixed(0)} 公尺（外勤模式）'
          : (position == null ? '無法取得位置（外勤模式）' : '不在公司範圍內（外勤模式）'),
      textColor: Colors.orange.shade700,
      backgroundColor: Colors.orange.shade50,
      icon: Icons.location_off,
      iconColor: Colors.orange,
    );
  }
}

class _StatusStyle {
  const _StatusStyle({
    required this.text,
    required this.textColor,
    required this.backgroundColor,
    required this.icon,
    required this.iconColor,
  });

  final String text;
  final Color textColor;
  final Color backgroundColor;
  final IconData icon;
  final Color iconColor;
}
