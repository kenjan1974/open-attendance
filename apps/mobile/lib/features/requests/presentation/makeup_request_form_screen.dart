// lib/features/requests/presentation/makeup_request_form_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/providers/server_date_provider.dart';
import '../requests_api.dart';

class MakeupRequestFormScreen extends ConsumerStatefulWidget {
  const MakeupRequestFormScreen({
    this.initialDate,
    this.initialType,
    super.key,
  });

  /// 從月曆快速跳轉時預帶日期（yyyy-MM-dd）
  final String? initialDate;

  /// 從月曆快速跳轉時預帶類型（clock_in / clock_out）
  final String? initialType;

  @override
  ConsumerState<MakeupRequestFormScreen> createState() =>
      _MakeupRequestFormScreenState();
}

// 補卡時段固定四值（2026-04 新規則）
const _clockInTimes = <String>['08:30', '14:00'];
const _clockOutTimes = <String>['12:30', '18:00'];

String _timeLabel(String time, String type) {
  if (type == 'clock_in') {
    return time == '08:30' ? '08:30（標準上班）' : '14:00（上午半天假後）';
  }
  return time == '12:30' ? '12:30（下午半天假）' : '18:00（標準下班）';
}

class _MakeupRequestFormScreenState
    extends ConsumerState<MakeupRequestFormScreen> {
  final _formKey = GlobalKey<FormState>();
  DateTime? _date;
  String? _makeupTime; // '08:30' | '14:00' | '12:30' | '18:00'
  String _type = 'clock_in'; // 'clock_in' | 'clock_out'
  final _reasonController = TextEditingController();
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    // 預帶日期與類型
    if (widget.initialDate != null) {
      final parts = widget.initialDate!.split('-');
      if (parts.length == 3) {
        _date = DateTime(
          int.parse(parts[0]),
          int.parse(parts[1]),
          int.parse(parts[2]),
        );
      }
    }
    if (widget.initialType != null) {
      _type = widget.initialType!;
    }
  }

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  String _formatDate(DateTime dt) =>
      '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  DateTime _resolveEffectiveToday() {
    return ref.read(serverDateProvider).requireValue;
  }

  DateTime _clampDate(DateTime value, DateTime min, DateTime max) {
    if (value.isBefore(min)) return min;
    if (value.isAfter(max)) return max;
    return value;
  }

  Future<void> _pickDate(DateTime effectiveToday) async {
    final earliest = effectiveToday.subtract(const Duration(days: 3));
    final picked = await showDatePicker(
      context: context,
      initialDate: _date != null
          ? _clampDate(_date!, earliest, effectiveToday)
          : effectiveToday,
      firstDate: DateTime(earliest.year, earliest.month, earliest.day),
      lastDate: effectiveToday,
    );
    if (picked != null) setState(() => _date = picked);
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_date == null) {
      _showError('請選擇補卡日期');
      return;
    }
    if (_makeupTime == null) {
      _showError('請選擇補卡時段');
      return;
    }

    final effectiveToday = _resolveEffectiveToday();
    final earliest = effectiveToday.subtract(const Duration(days: 3));
    if (_date!.isAfter(effectiveToday) || _date!.isBefore(earliest)) {
      _showError('補卡日期僅限系統日期起往前 3 天內');
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      final service = ref.read(requestsServiceProvider);
      await service.createMakeupRequest(
        date: _formatDate(_date!),
        makeupTime: _makeupTime!,
        type: _type,
        reason: _reasonController.text.trim(),
      );
      ref.invalidate(makeupRequestsProvider);
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('補卡申請已送出')));
        context.pop();
      }
    } catch (e) {
      if (mounted) _showError(_extractErrorMessage(e));
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  void _showError(String msg) {
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(msg), backgroundColor: Colors.red));
  }

  @override
  Widget build(BuildContext context) {
    final serverDateAsync = ref.watch(serverDateProvider);
    return serverDateAsync.when(
      loading: () => Scaffold(
        appBar: AppBar(title: const Text('補卡申請')),
        body: const Center(child: CircularProgressIndicator()),
      ),
      error: (e, _) => Scaffold(
        appBar: AppBar(title: const Text('補卡申請')),
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, color: Colors.red, size: 48),
              const SizedBox(height: 8),
              const Text('無法取得伺服器日期，請重試'),
              TextButton(
                onPressed: () => ref.invalidate(serverDateProvider),
                child: const Text('重試'),
              ),
            ],
          ),
        ),
      ),
      data: (effectiveToday) => _buildScaffold(effectiveToday),
    );
  }

  Widget _buildScaffold(DateTime effectiveToday) {
    return Scaffold(
      appBar: AppBar(title: const Text('補卡申請')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // 補卡類型
            const Text(
              '補卡類型',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
            ),
            const SizedBox(height: 8),
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'clock_in', label: Text('上班卡')),
                ButtonSegment(value: 'clock_out', label: Text('下班卡')),
              ],
              selected: {_type},
              onSelectionChanged: (val) => setState(() {
                _type = val.first;
                _makeupTime = null; // 切換類型時清掉時段選擇
              }),
            ),
            const SizedBox(height: 16),

            // 補卡日期
            InkWell(
              onTap: () => _pickDate(effectiveToday),
              child: InputDecorator(
                decoration: const InputDecoration(
                  labelText: '補卡日期（限 3 天內）',
                  border: OutlineInputBorder(),
                  suffixIcon: Icon(Icons.calendar_today),
                ),
                child: Text(
                  _date != null ? _formatDate(_date!) : '請選擇日期',
                  style: TextStyle(color: _date != null ? null : Colors.grey),
                ),
              ),
            ),
            const SizedBox(height: 16),

            // 補卡時段（僅可選四個固定值）
            DropdownButtonFormField<String>(
              key: ValueKey('makeup_time_${_type}_$_makeupTime'),
              initialValue: _makeupTime,
              decoration: InputDecoration(
                labelText: '補卡時段',
                border: const OutlineInputBorder(),
                helperText: _type == 'clock_in'
                    ? '上班卡僅限 08:30 或 14:00'
                    : '下班卡僅限 12:30 或 18:00',
              ),
              items: (_type == 'clock_in' ? _clockInTimes : _clockOutTimes)
                  .map(
                    (t) => DropdownMenuItem(
                      value: t,
                      child: Text(_timeLabel(t, _type)),
                    ),
                  )
                  .toList(),
              onChanged: (v) => setState(() => _makeupTime = v),
            ),
            const SizedBox(height: 16),

            // 補卡原因
            TextFormField(
              controller: _reasonController,
              decoration: const InputDecoration(
                labelText: '補卡原因',
                border: OutlineInputBorder(),
                hintText: '建議填寫',
              ),
              maxLines: 3,
            ),
            const SizedBox(height: 24),

            // 提交按鈕
            SizedBox(
              height: 48,
              child: ElevatedButton(
                onPressed: _isSubmitting ? null : _submit,
                child: _isSubmitting
                    ? const SizedBox(
                        width: 24,
                        height: 24,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('送出申請', style: TextStyle(fontSize: 16)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

String _extractErrorMessage(Object e) {
  try {
    final dynamic dioErr = e;
    final data = dioErr.response?.data;
    if (data is Map) {
      return (data['error'] ?? data['message'] ?? '$e').toString();
    }
  } catch (_) {}
  return '$e';
}
