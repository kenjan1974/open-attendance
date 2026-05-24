import 'package:dio/dio.dart';

/// 將 DioException 或一般 Exception 轉成用戶可讀的錯誤訊息。
/// 優先以 API response 的 `code` 欄位判斷業務錯誤，再 fallback 到 `error` 文字。
String extractApiErrorMessage(Object e) {
  if (e is DioException) {
    final data = e.response?.data;
    if (data is Map) {
      final code = data['code'] as String?;
      if (code != null) {
        switch (code) {
          case 'ALREADY_CLOCKED_IN':
            return '今日已打上班卡';
          case 'ALREADY_CLOCKED_OUT':
            return '今日已打下班卡';
          case 'NOT_CLOCKED_IN':
            return '尚未打上班卡，無法打下班卡';
          case 'OUT_OF_FENCE':
            return '您不在公司範圍內，請確認位置或選擇外勤打卡';
          case 'WIFI_REQUIRED':
          case 'WIFI_MISMATCH':
            return '請連接公司 Wi-Fi 後再打卡，或選擇外勤打卡';
          case 'INVALID_CLOCK_TIME':
            return '下班時間不得早於上班時間';
          case 'GPS_COORDS_REQUIRED':
            return 'GPS 打卡需要位置資訊';
          case 'DEVICE_ALREADY_CLOCKED_IN_TODAY':
            return '此手機今日已完成上班打卡，請使用本人手機打卡';
          case 'DEVICE_ALREADY_CLOCKED_OUT_TODAY':
            return '此手機今日已完成下班打卡，請使用本人手機打卡';
        }
      }
      final msg = (data['error'] ?? data['message'])?.toString();
      if (msg != null && msg.isNotEmpty) return msg;
    }
    if (e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout ||
        e.type == DioExceptionType.sendTimeout) {
      return '網路連線逾時，請稍後再試';
    }
    return '網路連線錯誤，請稍後再試';
  }
  return e.toString().replaceAll('Exception: ', '');
}
