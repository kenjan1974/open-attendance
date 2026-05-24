import 'package:attendance_app/core/models/company_settings.dart';
import 'package:attendance_app/features/clock_in/application/location_eligibility_service.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:geolocator/geolocator.dart';

void main() {
  const service = LocationEligibilityService();

  test('Wi-Fi 必要模式下，SSID 與 GPS 都符合才允許辦公室打卡', () {
    final result = service.evaluate(
      position: _position(lat: 25.033, lng: 121.5654),
      currentSsid: 'Office-WiFi',
      wifiEnabled: true,
      settings: const CompanySettings(
        lat: 25.033,
        lng: 121.5654,
        geoFenceRadius: 100,
        wifiSsid: 'Office-WiFi',
      ),
    );

    expect(result.canClockInOffice, isTrue);
    expect(result.gpsInFence, isTrue);
    expect(result.ssidMatch, isTrue);
    expect(result.suggestedMethod, ClockMethod.wifi);
  });

  test('Wi-Fi 必要模式下，GPS 符合但 SSID 不符時改走外勤', () {
    final result = service.evaluate(
      position: _position(lat: 25.033, lng: 121.5654),
      currentSsid: 'Guest-WiFi',
      wifiEnabled: true,
      settings: const CompanySettings(
        lat: 25.033,
        lng: 121.5654,
        geoFenceRadius: 100,
        wifiSsid: 'Office-WiFi',
      ),
    );

    expect(result.canClockInOffice, isFalse);
    expect(result.gpsInFence, isTrue);
    expect(result.ssidMatch, isFalse);
    expect(result.suggestedMethod, ClockMethod.remote);
  });

  test('Wi-Fi 必要模式下，未偵測到 Wi-Fi 時改走外勤', () {
    final result = service.evaluate(
      position: _position(lat: 25.033, lng: 121.5654),
      currentSsid: null,
      wifiEnabled: false,
      settings: const CompanySettings(
        lat: 25.033,
        lng: 121.5654,
        geoFenceRadius: 100,
        wifiSsid: 'Office-WiFi',
      ),
    );

    expect(result.canClockInOffice, isFalse);
    expect(result.gpsInFence, isTrue);
    expect(result.ssidMatch, isFalse);
    expect(result.wifiRequired, isTrue);
    expect(result.wifiEnabled, isFalse);
    expect(result.suggestedMethod, ClockMethod.remote);
  });

  test('未設定 Wi-Fi 時，GPS 在圍欄內即可用 GPS 打卡', () {
    final result = service.evaluate(
      position: _position(lat: 25.033, lng: 121.5654),
      currentSsid: null,
      wifiEnabled: false,
      settings: const CompanySettings(
        lat: 25.033,
        lng: 121.5654,
        geoFenceRadius: 100,
      ),
    );

    expect(result.canClockInOffice, isTrue);
    expect(result.wifiRequired, isFalse);
    expect(result.suggestedMethod, ClockMethod.gps);
  });
}

Position _position({required double lat, required double lng}) {
  return Position(
    latitude: lat,
    longitude: lng,
    timestamp: DateTime(2026, 4, 27),
    accuracy: 5,
    altitude: 0,
    altitudeAccuracy: 0,
    heading: 0,
    headingAccuracy: 0,
    speed: 0,
    speedAccuracy: 0,
  );
}
