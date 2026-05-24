import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/models/leave_request_preview.dart';
import '../../../core/models/leave_type.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/providers/server_date_provider.dart';
import '../requests_api.dart';

const Set<String> _fixedContinuousLeaveCodes = {
  'maternity_leave',
  'miscarriage_leave',
};

const Map<String, String> _miscarriageSubtypeLabels = {
  'over_3_months': '懷孕滿 3 個月以上流產',
  'between_2_and_3_months': '懷孕 2 個月以上未滿 3 個月流產',
  'under_2_months': '懷孕未滿 2 個月流產',
};

class LeaveRequestFormScreen extends ConsumerStatefulWidget {
  const LeaveRequestFormScreen({super.key});

  @override
  ConsumerState<LeaveRequestFormScreen> createState() =>
      _LeaveRequestFormScreenState();
}

class _LeaveRequestFormScreenState
    extends ConsumerState<LeaveRequestFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _reasonController = TextEditingController();

  LeaveType? _selectedLeaveType;
  String _unit = 'day';
  String _halfDayPeriod = 'am';
  String? _miscarriageSubtype;
  DateTime? _startDate;
  DateTime? _endDate;
  TimeOfDay? _startTime;
  TimeOfDay? _endTime;
  LeaveRequestPreview? _preview;
  String? _previewError;
  bool _isPreviewLoading = false;
  bool _isSubmitting = false;
  bool _isUploading = false;
  int _previewRequestId = 0;
  XFile? _attachmentFile;
  String? _uploadedAttachmentUrl;

  bool get _isFixedContinuousType {
    final code = _selectedLeaveType?.code;
    return code != null && _fixedContinuousLeaveCodes.contains(code);
  }

  bool get _usesSingleDatePicker => _isFixedContinuousType || _unit == 'hour';

  @override
  void dispose() {
    _reasonController.dispose();
    super.dispose();
  }

  String _formatDate(DateTime dt) =>
      '${dt.year}-${dt.month.toString().padLeft(2, '0')}-${dt.day.toString().padLeft(2, '0')}';

  String _formatTime(TimeOfDay time) =>
      '${time.hour.toString().padLeft(2, '0')}:${time.minute.toString().padLeft(2, '0')}';

  DateTime _parseDate(String value) => DateTime.parse(value);

  DateTime _resolveEffectiveToday() {
    return ref.read(serverDateProvider).requireValue;
  }

  DateTime _clampDate(DateTime value, DateTime min, DateTime max) {
    if (value.isBefore(min)) return min;
    if (value.isAfter(max)) return max;
    return value;
  }

  void _resetPreviewState() {
    _preview = null;
    _previewError = null;
    _isPreviewLoading = false;
  }

  _LeavePreviewArgs? _buildPreviewArgs() {
    final leaveType = _selectedLeaveType;
    final startDate = _startDate;
    if (leaveType == null || startDate == null) return null;

    if (_isFixedContinuousType) {
      if (leaveType.code == 'miscarriage_leave' && _miscarriageSubtype == null) {
        return null;
      }

      return _LeavePreviewArgs(
        leaveTypeId: leaveType.id,
        startDate: _formatDate(startDate),
        unit: 'day',
        miscarriageSubtype: _miscarriageSubtype,
      );
    }

    if (_unit == 'hour') {
      if (_startTime == null || _endTime == null) return null;
      final singleDate = _formatDate(startDate);
      return _LeavePreviewArgs(
        leaveTypeId: leaveType.id,
        startDate: singleDate,
        endDate: singleDate,
        unit: _unit,
        startTime: _formatTime(_startTime!),
        endTime: _formatTime(_endTime!),
      );
    }

    if (_endDate == null) return null;
    return _LeavePreviewArgs(
      leaveTypeId: leaveType.id,
      startDate: _formatDate(startDate),
      endDate: _formatDate(_endDate!),
      unit: _unit,
      startTime: _unit == 'half_day'
          ? (_halfDayPeriod == 'am' ? '08:30' : '14:00')
          : null,
      endTime: _unit == 'half_day'
          ? (_halfDayPeriod == 'am' ? '14:00' : '18:00')
          : null,
    );
  }

  Future<void> _refreshPreview() async {
    final args = _buildPreviewArgs();
    if (args == null) {
      if (!mounted) return;
      setState(() {
        _resetPreviewState();
        if (_isFixedContinuousType) {
          _endDate = null;
        }
      });
      return;
    }

    final requestId = ++_previewRequestId;
    setState(() {
      _isPreviewLoading = true;
      _previewError = null;
    });

    try {
      final preview = await ref.read(requestsServiceProvider).previewLeaveRequest(
            leaveTypeId: args.leaveTypeId,
            startDate: args.startDate,
            endDate: args.endDate,
            unit: args.unit,
            startTime: args.startTime,
            endTime: args.endTime,
            miscarriageSubtype: args.miscarriageSubtype,
          );
      if (!mounted || requestId != _previewRequestId) return;

      setState(() {
        _preview = preview;
        _previewError = null;
        _isPreviewLoading = false;
        _endDate = _parseDate(preview.endDate);
      });
    } catch (error) {
      if (!mounted || requestId != _previewRequestId) return;

      setState(() {
        _preview = null;
        _previewError = _extractErrorMessage(error);
        _isPreviewLoading = false;
        if (_isFixedContinuousType) {
          _endDate = null;
        }
      });
    }
  }

  Future<void> _pickDateRange(DateTime effectiveToday) async {
    final lastDate = DateTime(effectiveToday.year + 1, 12, 31);
    final picked = await showDateRangePicker(
      context: context,
      firstDate: effectiveToday,
      lastDate: lastDate,
      initialDateRange: _startDate != null && _endDate != null
          ? DateTimeRange(
              start: _clampDate(_startDate!, effectiveToday, lastDate),
              end: _clampDate(_endDate!, effectiveToday, lastDate),
            )
          : null,
    );
    if (picked == null) return;

    setState(() {
      _startDate = picked.start;
      _endDate = picked.end;
    });
    unawaited(_refreshPreview());
  }

  Future<void> _pickSingleDate(DateTime effectiveToday) async {
    final lastDate = DateTime(effectiveToday.year + 1, 12, 31);
    final picked = await showDatePicker(
      context: context,
      firstDate: effectiveToday,
      lastDate: lastDate,
      initialDate: _startDate != null
          ? _clampDate(_startDate!, effectiveToday, lastDate)
          : effectiveToday,
    );
    if (picked == null) return;

    setState(() {
      _startDate = picked;
      _endDate = _unit == 'hour' ? picked : null;
    });
    unawaited(_refreshPreview());
  }

  Future<void> _pickTime({required bool isStart}) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: isStart
          ? (_startTime ?? const TimeOfDay(hour: 9, minute: 0))
          : (_endTime ?? const TimeOfDay(hour: 18, minute: 0)),
    );
    if (picked == null) return;

    setState(() {
      if (isStart) {
        _startTime = picked;
      } else {
        _endTime = picked;
      }
    });
    unawaited(_refreshPreview());
  }

  Future<void> _pickAttachment() async {
    final picker = ImagePicker();
    final picked = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1920,
      maxHeight: 1920,
      imageQuality: 80,
    );
    if (picked == null) return;

    setState(() {
      _attachmentFile = picked;
      _uploadedAttachmentUrl = null;
    });
    await _uploadAttachment(picked);
  }

  Future<void> _uploadAttachment(XFile file) async {
    setState(() => _isUploading = true);
    try {
      final dio = ref.read(authenticatedDioProvider);
      final formData = FormData.fromMap({
        'file': await MultipartFile.fromFile(file.path, filename: file.name),
      });
      final res = await dio.post('/leave-requests/upload-attachment', data: formData);
      final url = res.data['data']?['url'] ?? res.data['url'];
      if (url != null) {
        setState(() => _uploadedAttachmentUrl = url as String);
      } else {
        _showError('附件上傳失敗');
      }
    } catch (error) {
      _showError('附件上傳失敗：${_extractErrorMessage(error)}');
      setState(() {
        _attachmentFile = null;
        _uploadedAttachmentUrl = null;
      });
    } finally {
      if (mounted) {
        setState(() => _isUploading = false);
      }
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    if (_selectedLeaveType == null) {
      _showError('請選擇假別');
      return;
    }
    if (_startDate == null || (!_usesSingleDatePicker && _endDate == null)) {
      _showError('請選擇請假日期');
      return;
    }
    if (_selectedLeaveType!.code == 'miscarriage_leave' && _miscarriageSubtype == null) {
      _showError('請選擇流產假類型');
      return;
    }
    if (_unit == 'hour' && (_startTime == null || _endTime == null)) {
      _showError('小時假請選擇起始與結束時間');
      return;
    }
    if (_selectedLeaveType!.requiresAttachment && _uploadedAttachmentUrl == null) {
      _showError('此假別需要上傳附件');
      return;
    }
    if (_isUploading) {
      _showError('附件上傳中，請稍候');
      return;
    }
    if (_isPreviewLoading) {
      _showError('系統正在計算請假資訊，請稍候');
      return;
    }

    final effectiveToday = _resolveEffectiveToday();
    if (_startDate!.isBefore(effectiveToday)) {
      _showError('請假日期不可早於系統日期');
      return;
    }

    final preview = _preview;
    if (preview == null) {
      _showError(_previewError ?? '請先完成請假資訊並取得預覽');
      return;
    }

    setState(() => _isSubmitting = true);
    try {
      await ref.read(requestsServiceProvider).createLeaveRequest(
            leaveTypeId: _selectedLeaveType!.id,
            startDate: preview.startDate,
            endDate: preview.endDate,
            unit: preview.unit,
            startTime: preview.startTime,
            endTime: preview.endTime,
            reason: _reasonController.text.trim(),
            attachmentUrl: _uploadedAttachmentUrl,
            miscarriageSubtype: _miscarriageSubtype,
          );
      ref.invalidate(leaveRequestsProvider);
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('請假申請已送出')));
        context.pop();
      }
    } catch (error) {
      if (mounted) _showError(_extractErrorMessage(error));
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  void _showError(String message) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red),
    );
  }

  @override
  Widget build(BuildContext context) {
    final leaveTypesAsync = ref.watch(leaveTypesProvider);
    final serverDateAsync = ref.watch(serverDateProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('請假申請')),
      body: serverDateAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Center(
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
        data: (effectiveToday) => leaveTypesAsync.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, _) => Center(child: Text('載入假別失敗：$error')),
          data: (leaveTypes) => _buildForm(leaveTypes, effectiveToday),
        ),
      ),
    );
  }

  Widget _buildForm(List<LeaveType> leaveTypes, DateTime effectiveToday) {
    return Form(
      key: _formKey,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          DropdownButtonFormField<LeaveType>(
            initialValue: _selectedLeaveType,
            decoration: const InputDecoration(
              labelText: '假別',
              border: OutlineInputBorder(),
            ),
            items: leaveTypes
                .map((leaveType) =>
                    DropdownMenuItem(value: leaveType, child: Text(leaveType.name)))
                .toList(),
            onChanged: (value) {
              setState(() {
                _selectedLeaveType = value;
                _unit = value != null &&
                        value.code != null &&
                        _fixedContinuousLeaveCodes.contains(value.code)
                    ? 'day'
                    : (value?.minUnit ?? 'day');
                _halfDayPeriod = 'am';
                _miscarriageSubtype = null;
                _startDate = null;
                _endDate = null;
                _startTime = null;
                _endTime = null;
                _resetPreviewState();
              });
            },
            validator: (value) => value == null ? '請選擇假別' : null,
          ),
          const SizedBox(height: 16),

          if (_selectedLeaveType != null) ...[
            const Text(
              '請假單位',
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
            ),
            const SizedBox(height: 8),
            SegmentedButton<String>(
              segments: _buildUnitSegments(),
              selected: {_unit},
              onSelectionChanged: (value) {
                setState(() {
                  _unit = value.first;
                  _startDate = null;
                  _endDate = null;
                  _startTime = null;
                  _endTime = null;
                  _resetPreviewState();
                });
              },
            ),
            const SizedBox(height: 16),

            if (_selectedLeaveType!.code == 'miscarriage_leave') ...[
              DropdownButtonFormField<String>(
                initialValue: _miscarriageSubtype,
                decoration: const InputDecoration(
                  labelText: '流產假類型',
                  border: OutlineInputBorder(),
                ),
                items: _miscarriageSubtypeLabels.entries
                    .map(
                      (entry) => DropdownMenuItem(
                        value: entry.key,
                        child: Text(entry.value),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  setState(() {
                    _miscarriageSubtype = value;
                    _resetPreviewState();
                  });
                  unawaited(_refreshPreview());
                },
                validator: (value) {
                  if (_selectedLeaveType?.code == 'miscarriage_leave' && value == null) {
                    return '請選擇流產假類型';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 16),
            ],

            if (_unit == 'half_day') ...[
              const Text(
                '上午／下午',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
              ),
              const SizedBox(height: 8),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(
                    value: 'am',
                    label: Text('上午 (08:30~14:00，午休不計)'),
                  ),
                  ButtonSegment(
                    value: 'pm',
                    label: Text('下午 (14:00~18:00)'),
                  ),
                ],
                selected: {_halfDayPeriod},
                onSelectionChanged: (value) {
                  setState(() {
                    _halfDayPeriod = value.first;
                    _resetPreviewState();
                  });
                  unawaited(_refreshPreview());
                },
              ),
              const SizedBox(height: 16),
            ],
          ],

          InkWell(
            onTap: () => _usesSingleDatePicker
                ? _pickSingleDate(effectiveToday)
                : _pickDateRange(effectiveToday),
            child: InputDecorator(
              decoration: InputDecoration(
                labelText: _isFixedContinuousType ? '起始日' : '請假日期',
                border: const OutlineInputBorder(),
                suffixIcon: const Icon(Icons.calendar_today),
              ),
              child: Text(
                _usesSingleDatePicker
                    ? (_startDate != null ? _formatDate(_startDate!) : '請選擇日期')
                    : (_startDate != null && _endDate != null
                        ? '${_formatDate(_startDate!)} ~ ${_formatDate(_endDate!)}'
                        : '請選擇日期範圍'),
                style: TextStyle(color: _startDate != null ? null : Colors.grey),
              ),
            ),
          ),
          const SizedBox(height: 16),

          if (_isFixedContinuousType) ...[
            InputDecorator(
              decoration: const InputDecoration(
                labelText: '結束日',
                border: OutlineInputBorder(),
              ),
              child: Text(
                _preview?.endDate ?? '選擇起始日後由系統自動帶出',
                style: TextStyle(color: _preview != null ? null : Colors.grey),
              ),
            ),
            const SizedBox(height: 16),
          ],

          if (_unit == 'hour') ...[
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
                        style: TextStyle(color: _startTime != null ? null : Colors.grey),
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
                        style: TextStyle(color: _endTime != null ? null : Colors.grey),
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
          ],

          if (_isPreviewLoading || _preview != null || _previewError != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: _previewError != null
                    ? Colors.red.withValues(alpha: 0.08)
                    : Colors.blue.withValues(alpha: 0.05),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: _previewError != null
                      ? Colors.red.withValues(alpha: 0.25)
                      : Colors.blue.withValues(alpha: 0.2),
                ),
              ),
              child: _isPreviewLoading
                  ? const Row(
                      children: [
                        SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                        SizedBox(width: 12),
                        Expanded(child: Text('正在預覽請假結果...')),
                      ],
                    )
                  : _previewError != null
                      ? Text(
                          _previewError!,
                          style: TextStyle(color: Colors.red.shade700),
                        )
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '預覽：${_preview!.startDate} ~ ${_preview!.endDate}',
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              '共 ${_formatDecimal(_preview!.hours)} 小時，扣抵 ${_formatDecimal(_preview!.chargeDays)} 天，工作日 ${_preview!.workDays} 天，${_preview!.requiresApproval ? '需簽核' : '免簽核'}',
                            ),
                          ],
                        ),
            ),
            const SizedBox(height: 16),
          ],

          TextFormField(
            controller: _reasonController,
            decoration: const InputDecoration(
              labelText: '請假事由',
              border: OutlineInputBorder(),
              hintText: '選填',
            ),
            maxLines: 3,
          ),
          const SizedBox(height: 16),

          if (_selectedLeaveType != null) ...[
            Text(
              '附件${_selectedLeaveType!.requiresAttachment ? '（必填）' : '（選填）'}',
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
            ),
            const SizedBox(height: 8),
            if (_attachmentFile != null) ...[
              Stack(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(8),
                    child: Image.file(
                      File(_attachmentFile!.path),
                      height: 160,
                      width: double.infinity,
                      fit: BoxFit.cover,
                    ),
                  ),
                  if (_isUploading)
                    Positioned.fill(
                      child: Container(
                        decoration: BoxDecoration(
                          color: Colors.black38,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: const Center(
                          child: CircularProgressIndicator(color: Colors.white),
                        ),
                      ),
                    ),
                  if (_uploadedAttachmentUrl != null)
                    Positioned(
                      top: 4,
                      right: 4,
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: const BoxDecoration(
                          color: Colors.green,
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.check,
                          color: Colors.white,
                          size: 16,
                        ),
                      ),
                    ),
                  Positioned(
                    top: 4,
                    left: 4,
                    child: GestureDetector(
                      onTap: () => setState(() {
                        _attachmentFile = null;
                        _uploadedAttachmentUrl = null;
                      }),
                      child: Container(
                        padding: const EdgeInsets.all(4),
                        decoration: BoxDecoration(
                          color: Colors.black54,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(
                          Icons.close,
                          color: Colors.white,
                          size: 16,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ] else
              OutlinedButton.icon(
                onPressed: _pickAttachment,
                icon: const Icon(Icons.attach_file),
                label: const Text('選擇附件圖片'),
              ),
            const SizedBox(height: 8),
          ],

          const SizedBox(height: 16),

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
    );
  }

  List<ButtonSegment<String>> _buildUnitSegments() {
    final leaveType = _selectedLeaveType;
    if (leaveType == null) return [];
    if (_isFixedContinuousType) {
      return const [ButtonSegment(value: 'day', label: Text('整天'))];
    }

    switch (leaveType.minUnit) {
      case 'hour':
        return const [
          ButtonSegment(value: 'hour', label: Text('小時')),
          ButtonSegment(value: 'half_day', label: Text('半天')),
          ButtonSegment(value: 'day', label: Text('整天')),
        ];
      case 'half_day':
        return const [
          ButtonSegment(value: 'half_day', label: Text('半天')),
          ButtonSegment(value: 'day', label: Text('整天')),
        ];
      default:
        return const [ButtonSegment(value: 'day', label: Text('整天'))];
    }
  }
}

String _formatDecimal(double value) {
  if (value == value.roundToDouble()) {
    return value.toStringAsFixed(0);
  }
  return value.toStringAsFixed(3).replaceFirst(RegExp(r'0+$'), '').replaceFirst(RegExp(r'\.$'), '');
}

String _extractErrorMessage(Object error) {
  try {
    final dynamic dioError = error;
    final data = dioError.response?.data;
    if (data is Map) {
      return (data['error'] ?? data['message'] ?? '$error').toString();
    }
  } catch (_) {}
  return '$error';
}

class _LeavePreviewArgs {
  final String leaveTypeId;
  final String startDate;
  final String? endDate;
  final String unit;
  final String? startTime;
  final String? endTime;
  final String? miscarriageSubtype;

  const _LeavePreviewArgs({
    required this.leaveTypeId,
    required this.startDate,
    this.endDate,
    required this.unit,
    this.startTime,
    this.endTime,
    this.miscarriageSubtype,
  });
}
