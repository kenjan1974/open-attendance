import 'package:dio/dio.dart';
import 'package:flutter/material.dart';

class OfflineClockSection extends StatelessWidget {
  const OfflineClockSection({
    super.key,
    required this.error,
    required this.onRetry,
  });

  final Object error;
  final VoidCallback onRetry;

  bool get _isNetworkError {
    final e = error;
    if (e is! DioException) return false;
    switch (e.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.connectionError:
        return true;
      default:
        return false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final isNetworkError = _isNetworkError;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      child: Column(
        children: [
          Icon(
            isNetworkError ? Icons.cloud_off : Icons.error_outline,
            size: 64,
            color: Colors.grey,
          ),
          const SizedBox(height: 16),
          Text(
            isNetworkError ? '無法連線到伺服器' : '載入失敗',
            style: Theme.of(
              context,
            ).textTheme.titleMedium?.copyWith(color: Colors.grey.shade700),
          ),
          const SizedBox(height: 8),
          Text(
            isNetworkError ? '請確認網路連線後重試' : '發生錯誤，請稍後再試',
            style: TextStyle(color: Colors.grey.shade600, fontSize: 14),
          ),
          const SizedBox(height: 16),
          ElevatedButton.icon(
            onPressed: onRetry,
            icon: const Icon(Icons.refresh),
            label: const Text('重新連線'),
          ),
        ],
      ),
    );
  }
}
