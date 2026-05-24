// lib/features/clock_in/attendance_api.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http_parser/http_parser.dart';
import '../../core/models/company_settings.dart';
import '../../core/models/monthly_attendance.dart';
import '../../core/models/today_attendance.dart';
import '../../core/network/dio_client.dart';
import '../auth/auth_notifier.dart';

// 公司 GPS / Wi-Fi 設定（打卡頁啟動時呼叫）
final companySettingsProvider = FutureProvider<CompanySettings?>((ref) async {
  final dio = ref.read(authenticatedDioProvider);
  try {
    final response = await dio.get('/company');
    return CompanySettings.fromJson(
      response.data['data'] as Map<String, dynamic>,
    );
  } catch (_) {
    return null; // 取得失敗時不阻擋打卡
  }
});

// 當日打卡狀態（watch 登入員工 ID，換人登入時自動重新抓取）
final todayAttendanceProvider = FutureProvider<TodayAttendance?>((ref) async {
  final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
  if (employeeId == null) return null;
  final dio = ref.read(authenticatedDioProvider);
  final response = await dio.get('/attendance/today');
  return TodayAttendance.fromJson(
    response.data['data'] as Map<String, dynamic>,
  );
});

// 月曆資料（以 (year, month) 為 family key，watch 員工 ID 確保換人後資料清空）
final monthlyAttendanceProvider = FutureProvider.autoDispose
    .family<MonthlyAttendance?, (int, int)>((ref, params) async {
      final employeeId = ref.watch(authProvider.select((s) => s.employee?.id));
      if (employeeId == null) return null;
      final dio = ref.read(authenticatedDioProvider);
      final (year, month) = params;
      final response = await dio.get(
        '/attendance/monthly',
        queryParameters: {'year': year, 'month': month},
      );
      return MonthlyAttendance.fromJson(
        response.data['data'] as Map<String, dynamic>,
      );
    });

// 打卡服務
class AttendanceApiService {
  AttendanceApiService(this._dio);
  final Dio _dio;

  Future<void> clockIn({
    required String method, // 'gps' | 'wifi'
    required String deviceId,
    double? lat,
    double? lng,
    double? accuracy,
    String? wifiSsid,
    bool isRemote = false,
    String? photoUrl,
    String? devicePlatform,
    String? deviceModel,
  }) async {
    await _dio.post(
      '/attendance/clock-in',
      data: {
        'method': method,
        'lat': ?lat,
        'lng': ?lng,
        'accuracy': ?accuracy,
        'wifiSsid': ?wifiSsid,
        'isRemote': isRemote,
        'photoUrl': ?photoUrl,
        'deviceId': deviceId,
        'devicePlatform': ?devicePlatform,
        'deviceModel': ?deviceModel,
      },
    );
  }

  Future<void> clockOut({
    required String method,
    required String deviceId,
    double? lat,
    double? lng,
    double? accuracy,
    String? wifiSsid,
    bool isRemote = false,
    String? photoUrl,
    String? devicePlatform,
    String? deviceModel,
  }) async {
    await _dio.post(
      '/attendance/clock-out',
      data: {
        'method': method,
        'lat': ?lat,
        'lng': ?lng,
        'accuracy': ?accuracy,
        'wifiSsid': ?wifiSsid,
        'isRemote': isRemote,
        'photoUrl': ?photoUrl,
        'deviceId': deviceId,
        'devicePlatform': ?devicePlatform,
        'deviceModel': ?deviceModel,
      },
    );
  }

  Future<String> uploadPhoto(String filePath) async {
    final formData = FormData.fromMap({
      'file': await MultipartFile.fromFile(
        filePath,
        filename: 'remote_${DateTime.now().millisecondsSinceEpoch}.jpg',
        // 明確指定 MIME type，避免 Dart/Dio 推斷錯誤導致伺服器 fileFilter 拒絕
        contentType: MediaType('image', 'jpeg'),
      ),
    });
    final response = await _dio.post(
      '/attendance/upload-photo',
      data: formData,
    );
    final url = response.data['data']?['url'] as String?;
    if (url == null || url.isEmpty) {
      throw Exception('照片上傳失敗：伺服器未回傳有效 URL');
    }
    return url;
  }
}

final attendanceServiceProvider = Provider<AttendanceApiService>((ref) {
  return AttendanceApiService(ref.read(authenticatedDioProvider));
});
