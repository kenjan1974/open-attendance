// lib/shared/widgets/request_shared_widgets.dart
import 'package:flutter/material.dart';
import '../../core/models/leave_request.dart';
import '../../shared/utils/date_formatter.dart';
import '../../shared/widgets/status_badge.dart';

Widget requestHeaderCard(String title, String status) {
  return Card(
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
            ),
          ),
          StatusBadge(status: status),
        ],
      ),
    ),
  );
}

Widget requestInfoTile(String label, String value) {
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: 80,
          child: Text(label,
              style: TextStyle(color: Colors.grey[600], fontSize: 14)),
        ),
        Expanded(child: Text(value, style: const TextStyle(fontSize: 14))),
      ],
    ),
  );
}

Widget requestApprovalStepsSection(ApprovalStep? step1, ApprovalStep? step2) {
  return Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      const Text('簽核進度',
          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
      const SizedBox(height: 12),
      if (step1 != null) requestStepTile('Step 1', step1),
      if (step2 != null) ...[
        const SizedBox(height: 8),
        requestStepTile('Step 2', step2),
      ],
      if (step1 == null && step2 == null)
        Text('尚未設定簽核流程', style: TextStyle(color: Colors.grey[500])),
    ],
  );
}

Widget requestStepTile(String label, ApprovalStep step) {
  final icon = switch (step.status) {
    'approved' =>
      const Icon(Icons.check_circle, color: Color(0xFF52C41A), size: 20),
    'rejected' =>
      const Icon(Icons.cancel, color: Color(0xFFFF4D4F), size: 20),
    _ => const Icon(Icons.radio_button_unchecked,
        color: Color(0xFFFAAD14), size: 20),
  };
  final statusText = switch (step.status) {
    'approved' => '已核准',
    'rejected' => '已駁回',
    _ => '待審核',
  };

  return Card(
    child: Padding(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          icon,
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('$label：${step.approverName ?? "審核者"}',
                    style: const TextStyle(fontWeight: FontWeight.w500)),
                const SizedBox(height: 2),
                Text(statusText,
                    style:
                        TextStyle(color: Colors.grey[600], fontSize: 13)),
                if (step.approvedAt != null)
                  Text(DateFormatter.ymdHm(step.approvedAt!),
                      style:
                          TextStyle(color: Colors.grey[500], fontSize: 12)),
                if (step.note != null && step.note!.isNotEmpty)
                  Text('備註：${step.note}',
                      style:
                          TextStyle(color: Colors.grey[500], fontSize: 12)),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

String requestUnitLabel(String unit) => switch (unit) {
      'hour' => '小時',
      'half_day' => '半天',
      _ => '天',
    };

String requestHoursText(double hours) =>
    hours % 1 == 0 ? '${hours.toInt()} 小時' : '$hours 小時';
