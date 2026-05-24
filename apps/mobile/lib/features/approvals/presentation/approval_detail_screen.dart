// lib/features/approvals/presentation/approval_detail_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/models/api_error.dart';
import '../../../core/models/leave_request.dart';
import '../../../core/models/overtime_request.dart';
import '../../../core/models/makeup_request.dart';
import '../../../shared/utils/date_formatter.dart';
import '../../../shared/widgets/request_shared_widgets.dart';
import '../approvals_api.dart';

/// 簽核詳情頁：顯示申請單詳情 + 底部核准/駁回按鈕
/// [type] = 'leave' | 'overtime' | 'makeup'
class ApprovalDetailScreen extends ConsumerStatefulWidget {
  const ApprovalDetailScreen({required this.type, required this.id, super.key});

  final String type;
  final String id;

  @override
  ConsumerState<ApprovalDetailScreen> createState() =>
      _ApprovalDetailScreenState();
}

class _ApprovalDetailScreenState extends ConsumerState<ApprovalDetailScreen> {
  Future<Map<String, dynamic>>? _future;
  bool _processing = false;

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<Map<String, dynamic>> _load() {
    return ref
        .read(approvalsServiceProvider)
        .fetchRequestDetail(requestType: widget.type, id: widget.id);
  }

  String get _title => switch (widget.type) {
    'leave' => '請假簽核',
    'overtime' => '加班簽核',
    'makeup' => '補卡簽核',
    _ => '簽核詳情',
  };

  Future<void> _handleAction(String action) async {
    final note = await _showNoteDialog(action);
    if (note == null) return;

    setState(() => _processing = true);
    try {
      final service = ref.read(approvalsServiceProvider);
      if (action == 'approve') {
        await service.approve(
          requestType: widget.type,
          id: widget.id,
          note: note,
        );
      } else {
        await service.reject(
          requestType: widget.type,
          id: widget.id,
          note: note,
        );
      }
      ref.invalidate(pendingApprovalsProvider);
      ref.invalidate(approvalHistoryProvider);

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(action == 'approve' ? '已核准' : '已駁回')),
      );
      context.pop(true);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(extractApiErrorMessage(e)),
          backgroundColor: Colors.red,
        ),
      );
    } finally {
      if (mounted) setState(() => _processing = false);
    }
  }

  /// 回傳 null = 使用者取消，空字串 = 不填備註
  Future<String?> _showNoteDialog(String action) async {
    final controller = TextEditingController();
    final isApprove = action == 'approve';
    final result = await showDialog<String?>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(isApprove ? '確認核准' : '確認駁回'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(isApprove ? '確定要核准這份申請單嗎？' : '確定要駁回這份申請單嗎？'),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: '備註（選填）',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => ctx.pop(null), child: const Text('取消')),
          TextButton(
            onPressed: () => ctx.pop(controller.text.trim()),
            style: TextButton.styleFrom(
              foregroundColor: isApprove ? null : Colors.red,
            ),
            child: Text(isApprove ? '確認核准' : '確認駁回'),
          ),
        ],
      ),
    );
    return result;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_title)),
      body: FutureBuilder<Map<String, dynamic>>(
        future: _future,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Center(child: CircularProgressIndicator());
          }
          if (snap.hasError) {
            return Center(child: Text('載入失敗：${snap.error}'));
          }
          final data = snap.data!;
          return _buildContent(data);
        },
      ),
    );
  }

  Widget _buildContent(Map<String, dynamic> data) {
    switch (widget.type) {
      case 'leave':
        return _LeaveApprovalBody(
          req: LeaveRequest.fromJson(data),
          processing: _processing,
          onApprove: () => _handleAction('approve'),
          onReject: () => _handleAction('reject'),
        );
      case 'overtime':
        return _OvertimeApprovalBody(
          req: OvertimeRequest.fromJson(data),
          processing: _processing,
          onApprove: () => _handleAction('approve'),
          onReject: () => _handleAction('reject'),
        );
      case 'makeup':
        return _MakeupApprovalBody(
          req: MakeupRequest.fromJson(data),
          processing: _processing,
          onApprove: () => _handleAction('approve'),
          onReject: () => _handleAction('reject'),
        );
      default:
        return const Center(child: Text('未知的申請類型'));
    }
  }
}

// ── 核准/駁回操作列 ──

Widget _actionBar({
  required bool enabled,
  required bool processing,
  required VoidCallback onApprove,
  required VoidCallback onReject,
}) {
  if (!enabled) {
    return Container(
      padding: const EdgeInsets.all(16),
      color: Colors.grey[100],
      child: Text(
        '此申請單已結案，無法再進行簽核',
        textAlign: TextAlign.center,
        style: TextStyle(color: Colors.grey[600]),
      ),
    );
  }
  return SafeArea(
    top: false,
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Expanded(
            child: SizedBox(
              height: 48,
              child: OutlinedButton.icon(
                onPressed: processing ? null : onReject,
                icon: const Icon(Icons.close, color: Colors.red),
                label: const Text(
                  '駁回',
                  style: TextStyle(color: Colors.red, fontSize: 16),
                ),
                style: OutlinedButton.styleFrom(
                  side: const BorderSide(color: Colors.red),
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: SizedBox(
              height: 48,
              child: ElevatedButton.icon(
                onPressed: processing ? null : onApprove,
                icon: const Icon(Icons.check),
                label: processing
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Text('核准', style: TextStyle(fontSize: 16)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF1677FF),
                  foregroundColor: Colors.white,
                ),
              ),
            ),
          ),
        ],
      ),
    ),
  );
}

// ── 請假簽核 body ──

class _LeaveApprovalBody extends StatelessWidget {
  const _LeaveApprovalBody({
    required this.req,
    required this.processing,
    required this.onApprove,
    required this.onReject,
  });

  final LeaveRequest req;
  final bool processing;
  final VoidCallback onApprove;
  final VoidCallback onReject;

  @override
  Widget build(BuildContext context) {
    final dateRange = req.startDate == req.endDate
        ? req.startDate
        : '${req.startDate} ~ ${req.endDate}';
    final isPending = req.overallStatus == 'pending';

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              requestHeaderCard(req.leaveTypeName ?? '請假', req.overallStatus),
              const SizedBox(height: 16),
              requestInfoTile('假別', req.leaveTypeName ?? '-'),
              requestInfoTile('日期', dateRange),
              if (req.startTime != null)
                requestInfoTile(
                  '時間',
                  '${req.startTime} ~ ${req.endTime ?? ""}',
                ),
              requestInfoTile('請假單位', requestUnitLabel(req.unit)),
              requestInfoTile('時數', requestHoursText(req.hours)),
              if (req.reason != null && req.reason!.isNotEmpty)
                requestInfoTile('事由', req.reason!),
              requestInfoTile('申請時間', DateFormatter.ymdHm(req.createdAt)),
              const Divider(height: 32),
              requestApprovalStepsSection(req.step1, req.step2),
            ],
          ),
        ),
        _actionBar(
          enabled: isPending,
          processing: processing,
          onApprove: onApprove,
          onReject: onReject,
        ),
      ],
    );
  }
}

// ── 加班簽核 body ──

class _OvertimeApprovalBody extends StatelessWidget {
  const _OvertimeApprovalBody({
    required this.req,
    required this.processing,
    required this.onApprove,
    required this.onReject,
  });

  final OvertimeRequest req;
  final bool processing;
  final VoidCallback onApprove;
  final VoidCallback onReject;

  @override
  Widget build(BuildContext context) {
    final isPending = req.overallStatus == 'pending';

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              requestHeaderCard(
                '${req.overtimeTypeLabel}加班',
                req.overallStatus,
              ),
              const SizedBox(height: 16),
              requestInfoTile('加班類型', req.overtimeTypeLabel),
              requestInfoTile('日期', req.date),
              requestInfoTile('時間', '${req.startTime} ~ ${req.endTime}'),
              requestInfoTile('時數', requestHoursText(req.hours)),
              if (req.reason != null && req.reason!.isNotEmpty)
                requestInfoTile('事由', req.reason!),
              requestInfoTile('申請時間', DateFormatter.ymdHm(req.createdAt)),
              const Divider(height: 32),
              requestApprovalStepsSection(req.step1, req.step2),
            ],
          ),
        ),
        _actionBar(
          enabled: isPending,
          processing: processing,
          onApprove: onApprove,
          onReject: onReject,
        ),
      ],
    );
  }
}

// ── 補卡簽核 body ──

class _MakeupApprovalBody extends StatelessWidget {
  const _MakeupApprovalBody({
    required this.req,
    required this.processing,
    required this.onApprove,
    required this.onReject,
  });

  final MakeupRequest req;
  final bool processing;
  final VoidCallback onApprove;
  final VoidCallback onReject;

  @override
  Widget build(BuildContext context) {
    final isPending = req.overallStatus == 'pending';

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              requestHeaderCard('補${req.typeLabel}', req.overallStatus),
              const SizedBox(height: 16),
              requestInfoTile('補卡類型', req.typeLabel),
              requestInfoTile('日期', req.date),
              requestInfoTile('補卡時間', req.makeupTime),
              if (req.reason != null && req.reason!.isNotEmpty)
                requestInfoTile('事由', req.reason!),
              requestInfoTile('申請時間', DateFormatter.ymdHm(req.createdAt)),
              const Divider(height: 32),
              requestApprovalStepsSection(req.step1, null),
            ],
          ),
        ),
        _actionBar(
          enabled: isPending,
          processing: processing,
          onApprove: onApprove,
          onReject: onReject,
        ),
      ],
    );
  }
}
