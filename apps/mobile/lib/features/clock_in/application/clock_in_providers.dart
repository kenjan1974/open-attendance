import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/services/location_service.dart';
import '../../../core/services/wifi_service.dart';
import 'location_eligibility_service.dart';

final locationServiceProvider = Provider<LocationService>(
  (ref) => LocationService(),
);

final wifiServiceProvider = Provider<WifiService>((ref) => WifiService());

final locationEligibilityServiceProvider = Provider<LocationEligibilityService>(
  (ref) => LocationEligibilityService(
    locationService: ref.read(locationServiceProvider),
  ),
);
