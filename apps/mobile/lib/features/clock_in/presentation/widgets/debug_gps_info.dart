import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

import '../../../../core/models/company_settings.dart';
import '../../application/location_eligibility_service.dart';

class DebugGpsInfo extends StatelessWidget {
  const DebugGpsInfo({
    super.key,
    required this.settings,
    required this.position,
    required this.wifiSsid,
    required this.eligibility,
  });

  final CompanySettings? settings;
  final Position? position;
  final String? wifiSsid;
  final LocationEligibilityResult? eligibility;

  @override
  Widget build(BuildContext context) {
    final isInFence = eligibility?.canClockInOffice ?? false;

    return Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: Colors.grey.shade200,
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '[測試] GPS 詳細資訊',
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.bold,
              color: Colors.grey.shade700,
            ),
          ),
          const SizedBox(height: 4),
          _DebugLine(
            '公司: ${settings?.lat?.toStringAsFixed(7) ?? "N/A"}, '
            '${settings?.lng?.toStringAsFixed(7) ?? "N/A"}',
          ),
          _DebugLine(
            '手機: ${position?.latitude.toStringAsFixed(7) ?? "N/A"}, '
            '${position?.longitude.toStringAsFixed(7) ?? "N/A"}',
          ),
          _DebugLine(
            'GPS精準度: ±${position?.accuracy.toStringAsFixed(1) ?? "N/A"} 公尺',
          ),
          _DebugLine(
            '圍欄半徑: ${settings?.geoFenceRadius.toStringAsFixed(0) ?? "N/A"} 公尺',
          ),
          _DebugLine(
            '手機 SSID: ${wifiSsid ?? "(無法取得)"}',
            color: isInFence ? Colors.green.shade700 : Colors.red.shade700,
          ),
          _DebugLine('公司 SSID: ${settings?.wifiSsid ?? "(未設定)"}'),
          _DebugLine(
            '距離: ${eligibility?.distanceMeters?.toStringAsFixed(1) ?? "N/A"} 公尺',
            color: isInFence ? Colors.green.shade700 : Colors.red.shade700,
            fontWeight: FontWeight.bold,
          ),
          _DebugLine(
            '判定: ${isInFence ? "在圍欄內" : "在圍欄外"}',
            color: isInFence ? Colors.green.shade700 : Colors.red.shade700,
          ),
        ],
      ),
    );
  }
}

class _DebugLine extends StatelessWidget {
  const _DebugLine(this.text, {this.color, this.fontWeight});

  final String text;
  final Color? color;
  final FontWeight? fontWeight;

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: TextStyle(
        fontSize: 11,
        fontFamily: 'monospace',
        color: color,
        fontWeight: fontWeight,
      ),
    );
  }
}
