import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../../auth/auth_notifier.dart';
import '../application/checkin_flow_controller.dart';
import '../application/clock_in_notifier.dart';
import '../application/clock_in_providers.dart';
import '../application/location_eligibility_service.dart';
import '../attendance_api.dart';
import 'widgets/clock_section.dart';
import 'widgets/exempt_screen.dart';
import 'widgets/location_status_card.dart';
import 'widgets/offline_clock_section.dart';
import 'widgets/today_clock_status.dart';

class CheckinScreen extends ConsumerStatefulWidget {
  const CheckinScreen({super.key});

  @override
  ConsumerState<CheckinScreen> createState() => _CheckinScreenState();
}

class _CheckinScreenState extends ConsumerState<CheckinScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulseController;
  Position? _currentPosition;
  String? _wifiSsid;
  bool _locationLoading = true;
  LocationEligibilityResult? _eligibility;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);
    _refreshLocationAndWifi();
  }

  @override
  Widget build(BuildContext context) {
    final employee = ref.watch(authProvider).employee;
    if (employee != null && employee.isClockExempt) {
      return Scaffold(
        appBar: AppBar(title: const Text('打卡')),
        body: ExemptScreen(isBoss: employee.role == 99),
      );
    }

    final todayAsync = ref.watch(todayAttendanceProvider);
    final clockState = ref.watch(clockInProvider);
    final companySettingsAsync = ref.watch(companySettingsProvider);

    ref.listen(clockInProvider.select((state) => state.errorMessage), (
      _,
      errorMessage,
    ) {
      if (errorMessage != null) _showErrorMessage(errorMessage);
    });

    return Scaffold(
      appBar: AppBar(
        title: const Text('打卡'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _refreshAll),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _refreshAll,
        child: ListView(
          children: [
            LocationStatusCard(
              isLoading: _locationLoading,
              companySettings: companySettingsAsync,
              position: _currentPosition,
              wifiSsid: _wifiSsid,
              eligibility: _eligibility,
            ),
            const SizedBox(height: 40),
            todayAsync.when(
              data: (todayStatus) => ClockSection(
                todayStatus: todayStatus,
                clockState: clockState,
                eligibility: _eligibility,
                pulseController: _pulseController,
                onClockIn: () => _handleClock(isClockIn: true),
                onClockOut: () => _handleClock(isClockIn: false),
              ),
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (e, _) =>
                  OfflineClockSection(error: e, onRetry: _refreshAll),
            ),
            const SizedBox(height: 40),
            todayAsync.when(
              data: (todayStatus) => TodayClockStatus(status: todayStatus),
              loading: () => const SizedBox.shrink(),
              error: (_, _) => const SizedBox.shrink(),
            ),
            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

  Future<void> _refreshAll() async {
    ref.invalidate(todayAttendanceProvider);
    ref.invalidate(companySettingsProvider);
    await _refreshLocationAndWifi();
  }

  Future<void> _refreshLocationAndWifi() async {
    if (!mounted) return;
    setState(() => _locationLoading = true);

    final locationService = ref.read(locationServiceProvider);
    final wifiService = ref.read(wifiServiceProvider);
    final position = await locationService.getCurrentPosition();
    final wifiEnabled = await wifiService.isWifiEnabled();
    final ssid = await wifiService.getCurrentSsid();
    final settings = await ref.read(companySettingsProvider.future);
    final eligibility = ref
        .read(locationEligibilityServiceProvider)
        .evaluate(
          position: position,
          currentSsid: ssid,
          wifiEnabled: wifiEnabled,
          settings: settings,
        );

    if (!mounted) return;
    setState(() {
      _currentPosition = position;
      _wifiSsid = ssid;
      _eligibility = eligibility;
      _locationLoading = false;
    });
  }

  Future<void> _handleClock({required bool isClockIn}) async {
    await ref
        .read(checkinFlowControllerProvider)
        .handleClock(
          context: context,
          ref: ref,
          isClockIn: isClockIn,
          position: _currentPosition,
          wifiSsid: _wifiSsid,
          eligibility: _eligibility,
          showSuccess: _showSuccessMessage,
          showError: _showErrorMessage,
        );
  }

  void _showSuccessMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(Icons.check_circle, color: Colors.white),
            const SizedBox(width: 8),
            Text(message),
          ],
        ),
        backgroundColor: Colors.green,
        duration: const Duration(seconds: 3),
      ),
    );
  }

  void _showErrorMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red),
    );
  }

  @override
  void dispose() {
    _pulseController.dispose();
    super.dispose();
  }
}
