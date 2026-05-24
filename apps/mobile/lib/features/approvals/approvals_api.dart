// lib/features/approvals/approvals_api.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/pending_approval.dart';
import '../../core/network/dio_client.dart';
import '../../core/network/api_helpers.dart';
import '../auth/auth_notifier.dart';

// ── Providers ──

class ApprovalHistoryQuery {
  const ApprovalHistoryQuery({
    required this.year,
    this.requestType,
    this.applicantId,
    this.page = 1,
    this.limit = 20,
  });

  final int year;
  final String? requestType;
  final String? applicantId;
  final int page;
  final int limit;

  Map<String, dynamic> toQueryParameters() {
    return {
      'year': year,
      'page': page,
      'limit': limit,
      if (requestType != null) 'requestType': requestType,
      if (applicantId != null) 'applicantId': applicantId,
    };
  }
}

class ApprovalHistoryPage {
  const ApprovalHistoryPage({
    required this.items,
    required this.total,
    required this.page,
    required this.limit,
  });

  final List<PendingApproval> items;
  final int total;
  final int page;
  final int limit;

  bool get hasMore => page * limit < total;
}

class ApprovalHistoryApplicant {
  const ApprovalHistoryApplicant({
    required this.id,
    required this.employeeNo,
    required this.name,
  });

  final String id;
  final String employeeNo;
  final String name;

  factory ApprovalHistoryApplicant.fromJson(Map<String, dynamic> json) {
    return ApprovalHistoryApplicant(
      id: json['id'] as String,
      employeeNo: (json['employeeNo'] as String?) ?? '',
      name: (json['name'] as String?) ?? '',
    );
  }
}

/// 待我簽核清單（含代理簽核）
final pendingApprovalsProvider = FutureProvider<List<PendingApproval>>((
  ref,
) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final dio = ref.read(authenticatedDioProvider);
  final res = await dio.get('/approvals/pending');
  final list = extractListData(res);
  return list.map(PendingApproval.fromJson).toList();
});

/// 已簽核歷史
final approvalHistoryProvider = FutureProvider<List<PendingApproval>>((
  ref,
) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return [];
  final service = ref.read(approvalsServiceProvider);
  final page = await service.fetchApprovalHistory(
    ApprovalHistoryQuery(year: _currentTaipeiYear()),
  );
  return page.items;
});

/// 待簽核數量（用於 profile badge）
final pendingApprovalCountProvider = Provider<int>((ref) {
  return ref
      .watch(pendingApprovalsProvider)
      .maybeWhen(data: (list) => list.length, orElse: () => 0);
});

// ── API Service ──

class ApprovalsApiService {
  ApprovalsApiService(this._dio);
  final Dio _dio;

  /// 取得指定申請單詳情（供簽核人查看）
  Future<Map<String, dynamic>> fetchRequestDetail({
    required String requestType,
    required String id,
  }) async {
    final path = switch (requestType) {
      'leave' => '/leave-requests/$id',
      'overtime' => '/overtime-requests/$id',
      'makeup' => '/makeup-requests/$id',
      _ => throw ArgumentError('未知的申請類型: $requestType'),
    };
    final res = await _dio.get(path);
    return res.data['data'] as Map<String, dynamic>;
  }

  Future<void> approve({
    required String requestType,
    required String id,
    String? note,
  }) async {
    final path = _actionPath(requestType, id, 'approve');
    await _dio.post(
      path,
      data: {if (note != null && note.isNotEmpty) 'note': note},
    );
  }

  Future<void> reject({
    required String requestType,
    required String id,
    String? note,
  }) async {
    final path = _actionPath(requestType, id, 'reject');
    await _dio.post(
      path,
      data: {if (note != null && note.isNotEmpty) 'note': note},
    );
  }

  Future<ApprovalHistoryPage> fetchApprovalHistory(
    ApprovalHistoryQuery query,
  ) async {
    final res = await _dio.get(
      '/approvals/history',
      queryParameters: query.toQueryParameters(),
    );
    final list = extractListData(res);
    final meta = (res.data['meta'] as Map<String, dynamic>?) ?? const {};

    return ApprovalHistoryPage(
      items: list.map(PendingApproval.fromJson).toList(),
      total: (meta['total'] as num?)?.toInt() ?? list.length,
      page: (meta['page'] as num?)?.toInt() ?? query.page,
      limit: (meta['limit'] as num?)?.toInt() ?? query.limit,
    );
  }

  Future<List<ApprovalHistoryApplicant>> fetchApprovalHistoryApplicants({
    required int year,
    String? requestType,
  }) async {
    final queryParameters = <String, dynamic>{'year': year};
    if (requestType != null) {
      queryParameters['requestType'] = requestType;
    }

    final res = await _dio.get(
      '/approvals/history/applicants',
      queryParameters: queryParameters,
    );
    final list = extractListData(res);
    return list.map(ApprovalHistoryApplicant.fromJson).toList();
  }

  String _actionPath(String requestType, String id, String action) {
    return switch (requestType) {
      'leave' => '/leave-requests/$id/$action',
      'overtime' => '/overtime-requests/$id/$action',
      'makeup' => '/makeup-requests/$id/$action',
      _ => throw ArgumentError('未知的申請類型: $requestType'),
    };
  }
}

final approvalsServiceProvider = Provider<ApprovalsApiService>((ref) {
  return ApprovalsApiService(ref.read(authenticatedDioProvider));
});

int _currentTaipeiYear() {
  return DateTime.now().toUtc().add(const Duration(hours: 8)).year;
}
