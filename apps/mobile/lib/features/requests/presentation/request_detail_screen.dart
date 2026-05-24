// lib/features/requests/presentation/request_detail_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/api_error.dart';
import '../../../core/models/leave_request.dart';
import '../../../core/models/overtime_request.dart';
import '../../../core/models/makeup_request.dart';
import '../../../shared/utils/date_formatter.dart';
import '../../../shared/widgets/request_shared_widgets.dart';
import '../requests_api.dart';

/// 通用申請單詳情頁
/// [type] = 'leave' | 'overtime' | 'makeup'
class RequestDetailScreen extends ConsumerStatefulWidget {
  const RequestDetailScreen({
    required this.type,
    required this.id,
    super.key,
  });

  final String type;
  final String id;

  @override
  ConsumerState<RequestDetailScreen> createState() =>
      _RequestDetailScreenState();
}

class _RequestDetailScreenState extends ConsumerState<RequestDetailScreen> {
  bool _isCancelling = false;

  String get _title => switch (widget.type) {
        'leave' => '請假申請單',
        'overtime' => '加班申請單',
        'makeup' => '補卡申請單',
        _ => '申請單',
      };

  Future<void> _cancel() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('確認撤銷'),
        content: const Text('確定要撤銷這份申請單嗎？'),
        actions: [
          TextButton(onPressed: () => ctx.pop(false), child: const Text('取消')),
          TextButton(
            onPressed: () => ctx.pop(true),
            child: const Text('確認撤銷', style: TextStyle(color: Colors.red)),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    setState(() => _isCancelling = true);
    try {
      final service = ref.read(requestsServiceProvider);
      switch (widget.type) {
        case 'leave':
          await service.cancelLeaveRequest(widget.id);
          ref.invalidate(leaveRequestsProvider);
        case 'overtime':
          await service.cancelOvertimeRequest(widget.id);
          ref.invalidate(overtimeRequestsProvider);
        case 'makeup':
          await service.cancelMakeupRequest(widget.id);
          ref.invalidate(makeupRequestsProvider);
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('已撤銷申請')),
        );
        context.pop();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(extractApiErrorMessage(e)),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isCancelling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_title)),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    switch (widget.type) {
      case 'leave':
        return _buildLeaveDetail();
      case 'overtime':
        return _buildOvertimeDetail();
      case 'makeup':
        return _buildMakeupDetail();
      default:
        return const Center(child: Text('未知的申請類型'));
    }
  }

  // ── 請假詳情 ──
  Widget _buildLeaveDetail() {
    final year = ref.watch(selectedRequestYearProvider);
    final asyncValue = ref.watch(leaveRequestsProvider(year));
    return asyncValue.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Center(child: Text('載入失敗：$e')),
      data: (list) {
        final req = list.where((r) => r.id == widget.id).firstOrNull;
        if (req == null) return const Center(child: Text('找不到此申請單'));
        return _leaveDetailContent(req);
      },
    );
  }

  Widget _leaveDetailContent(LeaveRequest req) {
    final dateRange = req.startDate == req.endDate
        ? req.startDate
        : '${req.startDate} ~ ${req.endDate}';

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        requestHeaderCard(req.leaveTypeName ?? '請假', req.overallStatus),
        const SizedBox(height: 16),
        requestInfoTile('假別', req.leaveTypeName ?? '-'),
        requestInfoTile('日期', dateRange),
        if (req.startTime != null)
          requestInfoTile('時間', '${req.startTime} ~ ${req.endTime ?? ""}'),
        requestInfoTile('請假單位', requestUnitLabel(req.unit)),
        requestInfoTile('時數', requestHoursText(req.hours)),
        if (req.reason != null && req.reason!.isNotEmpty)
          requestInfoTile('原因', req.reason!),
        requestInfoTile('申請時間', DateFormatter.ymdHm(req.createdAt)),
        const Divider(height: 32),
        requestApprovalStepsSection(req.step1, req.step2),
        if (req.overallStatus == 'pending') ...[
          const SizedBox(height: 24),
          _cancelButton(),
        ],
      ],
    );
  }

  // ── 加班詳情 ──
  Widget _buildOvertimeDetail() {
    final year = ref.watch(selectedRequestYearProvider);
    final asyncValue = ref.watch(overtimeRequestsProvider(year));
    return asyncValue.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Center(child: Text('載入失敗：$e')),
      data: (list) {
        final req = list.where((r) => r.id == widget.id).firstOrNull;
        if (req == null) return const Center(child: Text('找不到此申請單'));
        return _overtimeDetailContent(req);
      },
    );
  }

  Widget _overtimeDetailContent(OvertimeRequest req) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        requestHeaderCard('${req.overtimeTypeLabel}加班', req.overallStatus),
        const SizedBox(height: 16),
        requestInfoTile('加班類型', req.overtimeTypeLabel),
        requestInfoTile('日期', req.date),
        requestInfoTile('時間', '${req.startTime} ~ ${req.endTime}'),
        requestInfoTile('時數', requestHoursText(req.hours)),
        if (req.reason != null && req.reason!.isNotEmpty)
          requestInfoTile('原因', req.reason!),
        requestInfoTile('申請時間', DateFormatter.ymdHm(req.createdAt)),
        const Divider(height: 32),
        requestApprovalStepsSection(req.step1, req.step2),
        if (req.overallStatus == 'pending') ...[
          const SizedBox(height: 24),
          _cancelButton(),
        ],
      ],
    );
  }

  // ── 補卡詳情 ──
  Widget _buildMakeupDetail() {
    final year = ref.watch(selectedRequestYearProvider);
    final asyncValue = ref.watch(makeupRequestsProvider(year));
    return asyncValue.when(
      loading: () => const Center(child: CircularProgressIndicator()),
      error: (e, _) => Center(child: Text('載入失敗：$e')),
      data: (list) {
        final req = list.where((r) => r.id == widget.id).firstOrNull;
        if (req == null) return const Center(child: Text('找不到此申請單'));
        return _makeupDetailContent(req);
      },
    );
  }

  Widget _makeupDetailContent(MakeupRequest req) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        requestHeaderCard('補${req.typeLabel}', req.overallStatus),
        const SizedBox(height: 16),
        requestInfoTile('補卡類型', req.typeLabel),
        requestInfoTile('日期', req.date),
        requestInfoTile('補卡時間', req.makeupTime),
        if (req.reason != null && req.reason!.isNotEmpty)
          requestInfoTile('原因', req.reason!),
        requestInfoTile('申請時間', DateFormatter.ymdHm(req.createdAt)),
        const Divider(height: 32),
        requestApprovalStepsSection(req.step1, null),
        if (req.overallStatus == 'pending') ...[
          const SizedBox(height: 24),
          _cancelButton(),
        ],
      ],
    );
  }

  Widget _cancelButton() {
    return SizedBox(
      height: 48,
      child: OutlinedButton(
        onPressed: _isCancelling ? null : _cancel,
        style: OutlinedButton.styleFrom(
          foregroundColor: Colors.red,
          side: const BorderSide(color: Colors.red),
        ),
        child: _isCancelling
            ? const SizedBox(
                width: 24,
                height: 24,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : const Text('撤銷申請', style: TextStyle(fontSize: 16)),
      ),
    );
  }
}

