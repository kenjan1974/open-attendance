import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:geolocator/geolocator.dart';

import '../../../core/models/api_error.dart';
import '../../../core/services/device_identity_service.dart';
import '../attendance_api.dart';
import 'location_eligibility_service.dart';

class ClockInState {
  const ClockInState({
    this.isLoading = false,
    this.isProcessing = false,
    this.errorMessage,
  });

  final bool isLoading;
  final bool isProcessing;
  final String? errorMessage;

  ClockInState copyWith({
    bool? isLoading,
    bool? isProcessing,
    String? errorMessage,
    bool clearError = false,
  }) {
    return ClockInState(
      isLoading: isLoading ?? this.isLoading,
      isProcessing: isProcessing ?? this.isProcessing,
      errorMessage: clearError ? null : errorMessage ?? this.errorMessage,
    );
  }
}

class ClockInNotifier extends Notifier<ClockInState> {
  @override
  ClockInState build() => const ClockInState();

  Future<bool> clockIn({
    required ClockMethod method,
    required Position? position,
    required String? wifiSsid,
    required bool isRemote,
    String? photoUrl,
  }) {
    return _runClockAction(() async {
      final identity = await ref
          .read(deviceIdentityServiceProvider)
          .getIdentity();
      await ref
          .read(attendanceServiceProvider)
          .clockIn(
            method: method == ClockMethod.remote
                ? ClockMethod.gps.apiValue
                : method.apiValue,
            deviceId: identity.id,
            lat: position?.latitude,
            lng: position?.longitude,
            accuracy: position?.accuracy,
            wifiSsid: wifiSsid,
            isRemote: isRemote,
            photoUrl: photoUrl,
            devicePlatform: identity.platform,
            deviceModel: identity.model,
          );
    });
  }

  Future<bool> clockOut({
    required ClockMethod method,
    required Position? position,
    required String? wifiSsid,
    required bool isRemote,
    String? photoUrl,
  }) {
    return _runClockAction(() async {
      final identity = await ref
          .read(deviceIdentityServiceProvider)
          .getIdentity();
      await ref
          .read(attendanceServiceProvider)
          .clockOut(
            method: method == ClockMethod.remote
                ? ClockMethod.gps.apiValue
                : method.apiValue,
            deviceId: identity.id,
            lat: position?.latitude,
            lng: position?.longitude,
            accuracy: position?.accuracy,
            wifiSsid: wifiSsid,
            isRemote: isRemote,
            photoUrl: photoUrl,
            devicePlatform: identity.platform,
            deviceModel: identity.model,
          );
    });
  }

  Future<String?> uploadRemotePhoto(String filePath) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      return await ref.read(attendanceServiceProvider).uploadPhoto(filePath);
    } catch (e) {
      state = state.copyWith(errorMessage: extractApiErrorMessage(e));
      return null;
    } finally {
      state = state.copyWith(isLoading: false);
    }
  }

  Future<bool> _runClockAction(Future<void> Function() action) async {
    if (state.isProcessing) return false;
    state = state.copyWith(
      isLoading: true,
      isProcessing: true,
      clearError: true,
    );
    try {
      await action();
      ref.invalidate(todayAttendanceProvider);
      return true;
    } catch (e) {
      state = state.copyWith(errorMessage: extractApiErrorMessage(e));
      return false;
    } finally {
      state = state.copyWith(isLoading: false, isProcessing: false);
    }
  }
}

final clockInProvider = NotifierProvider<ClockInNotifier, ClockInState>(
  ClockInNotifier.new,
);
