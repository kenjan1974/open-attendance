// lib/core/models/company_settings.dart
class CompanySettings {
  final double? lat;
  final double? lng;
  final double geoFenceRadius; // 公尺，預設 100
  final String? wifiSsid;

  const CompanySettings({
    this.lat,
    this.lng,
    this.geoFenceRadius = 100,
    this.wifiSsid,
  });

  factory CompanySettings.fromJson(Map<String, dynamic> json) =>
      CompanySettings(
        lat: _toDouble(json['lat']),
        lng: _toDouble(json['lng']),
        geoFenceRadius: _toDouble(json['geoFenceRadius']) ?? 100,
        wifiSsid: json['wifiSsid'] as String?,
      );

  /// 處理 API 回傳值可能為 num 或 String（PostgreSQL numeric 類型）
  static double? _toDouble(dynamic value) {
    if (value == null) return null;
    if (value is num) return value.toDouble();
    if (value is String) return double.tryParse(value);
    return null;
  }
}
