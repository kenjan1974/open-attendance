// lib/shared/widgets/status_badge.dart
import 'package:flutter/material.dart';

/// 申請單狀態顏色徽章
class StatusBadge extends StatelessWidget {
  const StatusBadge({required this.status, super.key});
  final String status;

  static const _labels = {
    'pending': '待審核',
    'approved': '已核准',
    'rejected': '已駁回',
    'cancelled': '已撤銷',
  };

  static const _colors = {
    'pending': Color(0xFFFA8C16),
    'approved': Color(0xFF52C41A),
    'rejected': Color(0xFFFF4D4F),
    'cancelled': Color(0xFFBFBFBF),
  };

  @override
  Widget build(BuildContext context) {
    final color = _colors[status] ?? Colors.grey;
    final label = _labels[status] ?? status;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(4),
        border: Border.all(color: color),
      ),
      child: Text(
        label,
        style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w500),
      ),
    );
  }
}
