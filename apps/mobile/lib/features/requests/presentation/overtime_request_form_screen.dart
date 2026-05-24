// lib/features/requests/presentation/overtime_request_form_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/providers/server_date_provider.dart';
import '../requests_api.dart';

class OvertimeRequestFormScreen extends ConsumerStatefulWidget {
  const OvertimeRequestFormScreen({super.key});

  @override
  ConsumerState<OvertimeRequestFormScreen> createState() =>
      _OvertimeRequestFormScreenState();
}

class _OvertimeRequestFormScreenState
    extends ConsumerState<OvertimeRequestFormScreen> {
  final _formKey = GlobalKey<FormState>();
  DateTime? _date;
  TimeOfDay? _startTime;
  TimeOfDay? _endTime;
  String _overtimeType = 'weekend';
  final _reasonController = TextEditingController();
  bool _isSubmitting = false;

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  String _formatDate(DateTime dt) =>
      '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  String _formatTime(TimeOfDay t) =>
      '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  DateTime _resolveEffectiveToday() {
    return ref.read(serverDateProvider).requireValue;
  }

  DateTime _clampDate(DateTime value, DateTime min, DateTime max) {
    if (value.isBefore(min)) return min;
    if (value.isAfter(max)) return max;
    return value;
  }

  double _calculateHours() {
    if (_startTime == null || _endTime == null) return 0;
    final startMinutes = _startTime!.hour * 60 + _startTime!.minute;
    final endMinutes = _endTime!.hour * 60 + _endTime!.minute;
    return (endMinutes - startMinutes) / 60.0;
  }

  Future<void> _pickDate(DateTime effectiveToday) async {
    final firstDate = effectiveToday.add(const Duration(days: 1));
    final lastDate = DateTime(effectiveToday.year + 1, 12, 31);
    // 假日類型只能選非工作日（週末）；颱風/國定假日可選任意日
    final bool weekendOnly = _overtimeType == 'weekend';
    DateTime? initial = _date != null ? _clampDate(_date!, firstDate, lastDate) : firstDate;
    // 若 weekendOnly 且 initial 是工作日，往後找到第一個週末
    if (weekendOnly) {
      while (initial!.weekday != DateTime.saturday && initial.weekday != DateTime.sunday) {
        initial = initial.add(const Duration(days: 1));
      }
    }
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: firstDate,
      lastDate: lastDate,
      selectableDayPredicate: weekendOnly
          ? (day) => day.weekday == DateTime.saturday || day.weekday == DateTime.sunday
          : null,
    );
    if (picked != null) setState(() => _date = picked);
  }

  Future<void> _pickTime({required bool isStart}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: isStart
          ? (_startTime ?? const TimeOfDay(hour: 9, minute: 0))
          : (_endTime ?? const TimeOfDay(hour: 18, minute: 0)),
    );
    if (picked != null) {
      setState(() {
        if (isStart) {
          _startTime = picked;
        } else {
          _endTime = picked;
        }
      });
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_date == null) {
      _showError('請選擇加班日期');
      return;
    }
    if (_startTime == null || _endTime == null) {
      _showError('請選擇加班時間');
      return;
    }

    final effectiveToday = _resolveEffectiveToday();
    if (!_date!.isAfter(effectiveToday)) {
      _showError('加班日期必須晚於系統日期');
      return;
    }
    if (_overtimeType == 'weekend' &&
        _date!.weekday != DateTime.saturday &&
        _date!.weekday != DateTime.sunday) {
      _showError('假日加班僅能選週六或週日');
      return;
    }

    final hours = _calculateHours();
    if (hours <= 0) {
      _showError('加班時數必須大於 0');
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      final service = ref.read(requestsServiceProvider);
      await service.createOvertimeRequest(
        date: _formatDate(_date!),
        startTime: _formatTime(_startTime!),
        endTime: _formatTime(_endTime!),
        hours: hours,
        overtimeType: _overtimeType,
        reason: _reasonController.text.trim(),
      );
      ref.invalidate(overtimeRequestsProvider);
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('加班申請已送出')));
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
        appBar: AppBar(title: const Text('加班申請')),
        body: const Center(child: CircularProgressIndicator()),
      ),
      error: (e, _) => Scaffold(
        appBar: AppBar(title: const Text('加班申請')),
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
      appBar: AppBar(title: const Text('加班申請')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            // 加班類型
            const Text(
              '加班類型',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
            ),
            const SizedBox(height: 8),
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'weekend', label: Text('假日')),
                ButtonSegment(value: 'holiday', label: Text('國定假日')),
                ButtonSegment(value: 'typhoon', label: Text('颱風天')),
              ],
              selected: {_overtimeType},
              onSelectionChanged: (val) => setState(() {
                _overtimeType = val.first;
                // 切換為假日類型時，若已選的日期是工作日則清除
                if (_overtimeType == 'weekend' &&
                    _date != null &&
                    _date!.weekday != DateTime.saturday &&
                    _date!.weekday != DateTime.sunday) {
                  _date = null;
                }
              }),
            ),
            const SizedBox(height: 16),

            // 加班日期
            InkWell(
              onTap: () => _pickDate(effectiveToday),
              child: InputDecorator(
                decoration: const InputDecoration(
                  labelText: '加班日期',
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

            // 加班起訖時間
            Row(
              children: [
                Expanded(
                  child: InkWell(
                    onTap: () => _pickTime(isStart: true),
                    child: InputDecorator(
                      decoration: const InputDecoration(
                        labelText: '開始時間',
                        border: OutlineInputBorder(),
                        suffixIcon: Icon(Icons.access_time),
                      ),
                      child: Text(
                        _startTime != null ? _formatTime(_startTime!) : '選擇時間',
                        style: TextStyle(
                          color: _startTime != null ? null : Colors.grey,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: InkWell(
                    onTap: () => _pickTime(isStart: false),
                    child: InputDecorator(
                      decoration: const InputDecoration(
                        labelText: '結束時間',
                        border: OutlineInputBorder(),
                        suffixIcon: Icon(Icons.access_time),
                      ),
                      child: Text(
                        _endTime != null ? _formatTime(_endTime!) : '選擇時間',
                        style: TextStyle(
                          color: _endTime != null ? null : Colors.grey,
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // 計算時數
            if (_startTime != null && _endTime != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.blue.withValues(alpha: 0.05),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '預計加班：${_calculateHours()} 小時',
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ),
              const SizedBox(height: 16),
            ],

            // 加班原因
            TextFormField(
              controller: _reasonController,
              decoration: const InputDecoration(
                labelText: '加班原因',
                border: OutlineInputBorder(),
                hintText: '選填',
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
