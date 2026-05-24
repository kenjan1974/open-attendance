// lib/shared/widgets/empty_state.dart
import 'package:flutter/material.dart';

/// 空列表佔位元件
class EmptyState extends StatelessWidget {
  const EmptyState({this.message = '目前沒有資料', this.icon, super.key});
  final String message;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon ?? Icons.inbox_outlined, size: 64, color: Colors.grey[300]),
          const SizedBox(height: 16),
          Text(
            message,
            style: TextStyle(fontSize: 16, color: Colors.grey[500]),
          ),
        ],
      ),
    );
  }
}
