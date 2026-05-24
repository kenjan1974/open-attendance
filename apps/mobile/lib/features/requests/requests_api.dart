// lib/features/requests/requests_api.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/leave_type.dart';
import '../../core/models/leave_request.dart';
import '../../core/models/leave_request_preview.dart';
import '../../core/models/overtime_request.dart';
import '../../core/models/makeup_request.dart';
import '../../core/models/leave_balance.dart';
import '../../core/network/dio_client.dart';
import '../../core/network/api_helpers.dart';
import '../auth/auth_notifier.dart';

// ── Providers ──

/// 申請單頁目前選取的年度，預設為當前年。
class SelectedRequestYearNotifier extends Notifier<int> {
  @override
  int build() => DateTime.now().year;

  void setYear(int year) => state = year;
}

final selectedRequestYearProvider =
    NotifierProvider<SelectedRequestYearNotifier, int>(
  SelectedRequestYearNotifier.new,
);

final leaveTypesProvider = FutureProvider<List<LeaveType>>((ref) async {
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/leave-types');
  final list = res.data['data'] as List;
  return list
      .map((e) => LeaveType.fromJson(e as Map<String, dynamic>))
      .where((t) => t.isActive)
      .toList()
    ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
});

final leaveRequestsProvider =
    FutureProvider.family<List<LeaveRequest>, int>((ref, year) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/leave-requests', queryParameters: {
    'startDate': '$year-01-01',
    'endDate': '$year-12-31',
    'limit': '1000',
  });
  final list = extractListData(res);
  return list.map(LeaveRequest.fromJson).toList();
});

final overtimeRequestsProvider =
    FutureProvider.family<List<OvertimeRequest>, int>((ref, year) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/overtime-requests', queryParameters: {
    'startDate': '$year-01-01',
    'endDate': '$year-12-31',
    'limit': '1000',
  });
  final list = extractListData(res);
  return list.map(OvertimeRequest.fromJson).toList();
});

final makeupRequestsProvider =
    FutureProvider.family<List<MakeupRequest>, int>((ref, year) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/makeup-requests', queryParameters: {
    'startDate': '$year-01-01',
    'endDate': '$year-12-31',
    'limit': '1000',
  });
  final list = extractListData(res);
  return list.map(MakeupRequest.fromJson).toList();
});

final leaveBalancesProvider = FutureProvider.family<List<LeaveBalance>, int>((
  ref,
  year,
) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get(
    '/leave-balances/me',
    queryParameters: {'year': year},
  );
  final list = res.data['data'] as List;
  return list
      .map((e) => LeaveBalance.fromJson(e as Map<String, dynamic>))
      .toList();
});

// ── API Service ──

class RequestsApiService {
  RequestsApiService(this._dio);
  final Dio _dio;

  // 請假
  Future<void> createLeaveRequest({
    required String leaveTypeId,
    required String startDate,
    required String endDate,
    required String unit,
    double? hours,
    String? startTime,
    String? endTime,
    String? reason,
    String? attachmentUrl,
    String? miscarriageSubtype,
  }) async {
    await _dio.post(
      '/leave-requests',
      data: {
        'leaveTypeId': leaveTypeId,
        'startDate': startDate,
        'endDate': endDate,
        'unit': unit,
        'hours': ?hours,
        'startTime': ?startTime,
        'endTime': ?endTime,
        'miscarriageSubtype': ?miscarriageSubtype,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
        if (attachmentUrl != null && attachmentUrl.isNotEmpty)
          'attachmentUrl': attachmentUrl,
      },
    );
  }

  Future<LeaveRequestPreview> previewLeaveRequest({
    required String leaveTypeId,
    required String startDate,
    String? endDate,
    required String unit,
    String? startTime,
    String? endTime,
    String? miscarriageSubtype,
  }) async {
    final res = await _dio.post(
      '/leave-requests/preview',
      data: {
        'leaveTypeId': leaveTypeId,
        'startDate': startDate,
        'endDate': ?endDate,
        'unit': unit,
        'startTime': ?startTime,
        'endTime': ?endTime,
        'miscarriageSubtype': ?miscarriageSubtype,
      },
    );
    final data = res.data['data'];
    if (data is! Map<String, dynamic>) {
      throw const FormatException('Invalid leave preview response');
    }
    return LeaveRequestPreview.fromJson(data);
  }

  Future<void> cancelLeaveRequest(String id) async {
    await _dio.put('/leave-requests/$id/cancel');
  }

  // 加班
  Future<void> createOvertimeRequest({
    required String date,
    required String startTime,
    required String endTime,
    required double hours,
    required String overtimeType,
    String? reason,
  }) async {
    await _dio.post(
      '/overtime-requests',
      data: {
        'date': date,
        'startTime': startTime,
        'endTime': endTime,
        'hours': hours,
        'overtimeType': overtimeType,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
      },
    );
  }

  Future<void> cancelOvertimeRequest(String id) async {
    await _dio.put('/overtime-requests/$id/cancel');
  }

  // 補卡
  Future<void> createMakeupRequest({
    required String date,
    required String makeupTime,
    required String type,
    String? reason,
  }) async {
    await _dio.post(
      '/makeup-requests',
      data: {
        'date': date,
        'makeupTime': makeupTime,
        'type': type,
        if (reason != null && reason.isNotEmpty) 'reason': reason,
      },
    );
  }

  Future<void> cancelMakeupRequest(String id) async {
    await _dio.put('/makeup-requests/$id/cancel');
  }
}

final requestsServiceProvider = Provider<RequestsApiService>((ref) {
  return RequestsApiService(ref.read(authenticatedDioProvider));
});
