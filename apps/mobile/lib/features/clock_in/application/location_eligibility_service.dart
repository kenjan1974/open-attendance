import 'package:geolocator/geolocator.dart';

import '../../../core/models/company_settings.dart';
import '../../../core/services/location_service.dart';

enum ClockMethod {
  gps('gps'),
  wifi('wifi'),
  remote('remote');

  const ClockMethod(this.apiValue);

  final String apiValue;
}

class LocationEligibilityResult {
  const LocationEligibilityResult({
    required this.canClockInOffice,
    required this.gpsInFence,
    required this.ssidMatch,
    required this.wifiRequired,
    required this.wifiEnabled,
    required this.suggestedMethod,
    this.distanceMeters,
  });

  final bool canClockInOffice;
  final bool gpsInFence;
  final bool ssidMatch;
  final bool wifiRequired;
  final bool wifiEnabled;
  final ClockMethod suggestedMethod;
  final double? distanceMeters;

  bool get shouldUseRemote => !canClockInOffice;
}

class LocationEligibilityService {
  const LocationEligibilityService({LocationService? locationService})
    : _locationService = locationService;

  final LocationService? _locationService;

  LocationEligibilityResult evaluate({
    required Position? position,
    required String? currentSsid,
    required bool wifiEnabled,
    required CompanySettings? settings,
  }) {
    if (settings == null) {
      return LocationEligibilityResult(
        canClockInOffice: false,
        gpsInFence: false,
        ssidMatch: false,
        wifiRequired: false,
        wifiEnabled: wifiEnabled,
        suggestedMethod: ClockMethod.remote,
      );
    }

    final expectedSsid = settings.wifiSsid?.trim();
    final wifiRequired = expectedSsid != null && expectedSsid.isNotEmpty;
    final ssidMatch = currentSsid?.trim() == expectedSsid;
    final distance = _calculateDistance(position, settings);
    final gpsInFence = _isGpsInFence(position, settings, distance);

    if (wifiRequired) {
      final canClockInOffice = ssidMatch && gpsInFence;
      return LocationEligibilityResult(
        canClockInOffice: canClockInOffice,
        gpsInFence: gpsInFence,
        ssidMatch: ssidMatch,
        wifiRequired: true,
        wifiEnabled: wifiEnabled,
        suggestedMethod: canClockInOffice
            ? ClockMethod.wifi
            : ClockMethod.remote,
        distanceMeters: distance,
      );
    }

    final canClockInOffice = gpsInFence;
    return LocationEligibilityResult(
      canClockInOffice: canClockInOffice,
      gpsInFence: gpsInFence,
      ssidMatch: false,
      wifiRequired: false,
      wifiEnabled: wifiEnabled,
      suggestedMethod: canClockInOffice ? ClockMethod.gps : ClockMethod.remote,
      distanceMeters: distance,
    );
  }

  double? _calculateDistance(Position? position, CompanySettings settings) {
    if (position == null || settings.lat == null || settings.lng == null) {
      return null;
    }
    return (_locationService ?? LocationService()).calculateDistance(
      position.latitude,
      position.longitude,
      settings.lat!,
      settings.lng!,
    );
  }

  bool _isGpsInFence(
    Position? position,
    CompanySettings settings,
    double? distance,
  ) {
    if (position == null || distance == null) return false;
    final effectiveDistance = (distance - position.accuracy).clamp(
      0,
      double.infinity,
    );
    return effectiveDistance <= settings.geoFenceRadius;
  }
}
