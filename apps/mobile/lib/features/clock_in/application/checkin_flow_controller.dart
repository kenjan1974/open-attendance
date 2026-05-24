import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../presentation/widgets/checkin_dialogs.dart';
import 'clock_in_notifier.dart';
import 'location_eligibility_service.dart';
import 'remote_photo_service.dart';

class CheckinFlowController {
  const CheckinFlowController();

  Future<void> handleClock({
    required BuildContext context,
    required WidgetRef ref,
    required bool isClockIn,
    required Position? position,
    required String? wifiSsid,
    required LocationEligibilityResult? eligibility,
    required void Function(String message) showSuccess,
    required void Function(String message) showError,
  }) async {
    if (ref.read(clockInProvider).isProcessing) return;

    final confirmed = await showConfirmClockDialog(
      context,
      isClockIn: isClockIn,
    );
    if (!confirmed || !context.mounted) return;

    if (!await _hasNetwork()) {
      showError('無網路連線，請確認網路後重試');
      return;
    }
    if (!context.mounted) return;

    if (position == null && (eligibility?.shouldUseRemote ?? true)) {
      final permission = await Geolocator.checkPermission();
      if (!context.mounted) return;
      if (permission == LocationPermission.deniedForever) {
        showLocationPermissionDialog(context);
        return;
      }
    }

    if (eligibility?.shouldUseRemote ?? true) {
      if (!context.mounted) return;
      await _handleRemoteClock(
        context: context,
        ref: ref,
        isClockIn: isClockIn,
        position: position,
        eligibility: eligibility,
        showSuccess: showSuccess,
        showError: showError,
      );
      return;
    }

    final success = isClockIn
        ? await ref
              .read(clockInProvider.notifier)
              .clockIn(
                method: eligibility!.suggestedMethod,
                position: position,
                wifiSsid: wifiSsid,
                isRemote: false,
              )
        : await ref
              .read(clockInProvider.notifier)
              .clockOut(
                method: eligibility!.suggestedMethod,
                position: position,
                wifiSsid: wifiSsid,
                isRemote: false,
              );
    if (success) showSuccess(isClockIn ? '上班打卡成功！' : '下班打卡成功！');
  }

  Future<void> _handleRemoteClock({
    required BuildContext context,
    required WidgetRef ref,
    required bool isClockIn,
    required Position? position,
    required LocationEligibilityResult? eligibility,
    required void Function(String message) showSuccess,
    required void Function(String message) showError,
  }) async {
    final confirmed = await showRemoteClockDialog(
      context,
      isClockIn: isClockIn,
      distanceMeters: eligibility?.distanceMeters,
    );
    if (!confirmed || !context.mounted) return;

    final photo = await ref.read(remotePhotoServiceProvider).takePhoto();
    if (!photo.isSuccess) {
      showError(photo.errorMessage ?? '外勤打卡取消');
      return;
    }

    final photoUrl = await ref
        .read(clockInProvider.notifier)
        .uploadRemotePhoto(photo.path!);
    if (photoUrl == null) return;

    final success = isClockIn
        ? await ref
              .read(clockInProvider.notifier)
              .clockIn(
                method: ClockMethod.remote,
                position: position,
                wifiSsid: null,
                isRemote: true,
                photoUrl: photoUrl,
              )
        : await ref
              .read(clockInProvider.notifier)
              .clockOut(
                method: ClockMethod.remote,
                position: position,
                wifiSsid: null,
                isRemote: true,
                photoUrl: photoUrl,
              );
    if (success) showSuccess(isClockIn ? '外勤上班打卡成功！' : '外勤下班打卡成功！');
  }

  Future<bool> _hasNetwork() async {
    final connectivity = await Connectivity().checkConnectivity();
    return !connectivity.contains(ConnectivityResult.none);
  }
}

final checkinFlowControllerProvider = Provider<CheckinFlowController>(
  (ref) => const CheckinFlowController(),
);
