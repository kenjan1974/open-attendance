# Attendance App

App 專案只保留 Flutter 特定上下文；跨專案現況與規格請先看根目錄文件。

## 先看這些

- `../docs/README.md`
- `../docs/system-overview.md`
- `../docs/current-state.md`
- `lib/router/app_router.dart`
- `app/docs/APP_Development_Plan.md`
- `app/docs/Flutter_APP_Development.md`

## App 專案規則

- 日期限制要以 `/attendance/today` 的 server date 為準，不用裝置本地日期。
- `LINE` 手機登入需處理 `bound` / `unbound` 狀態，不要假設只有 `success`。
- `web/flutter_bootstrap.js` 的 placeholder 不能被改壞。
- `attachmentUrl` 雖存在於 API / model，但目前請假表單 UI 尚未提供附件上傳入口。

## 目前實作重點

- `lib/router/app_router.dart` 已有登入、打卡、申請單、通知、個人與簽核路由。
- `lib/features/profile/presentation/profile_screen.dart` 已完成變更密碼、LINE 解除綁定、關於系統。
- `lib/features/attendance/presentation/monthly_report_screen.dart` 已使用月資料 summary 與每日明細欄位。
- `Employee.isClockExempt`（`role == 99` 或 `noClockRequired`）為老闆／免打卡員工統一判斷；打卡頁顯示專屬說明、月曆/月報表加紫色 banner 並隱藏異常圖標。
- `package.json` 只負責 Flutter Web 的 Playwright E2E；主程式依賴以 `pubspec.yaml` 為準。
- 社群登入失敗（LINE / Google / Apple）一律包成 `SocialAuthException`（`lib/features/auth/social_auth_exception.dart`），分 `sdk` / `api` 兩階段，並在 `LoginErrorDialog` 顯示細節 + 「複製錯誤」按鈕；同時透過 `LoginErrorReporter` 非阻塞 POST 到 `/auth/login-error`，把平台/OS/SSID/裝置型號寫進 Azure log。新增登入錯誤訊息時請走這條路徑，不要回到 SnackBar。

#### POST `/attendance/clock-in` — 上班打卡

```
Request:
  GPS 打卡：       { "method": "gps",    "lat": 25.0478, "lng": 121.5319 }
  Wi-Fi 打卡：     { "method": "wifi",   "wifiSsid": "CompanyWifi" }
  外勤打卡：       { "method": "gps",    "lat": 25.1234, "lng": 121.4567,
                    "isRemote": true, "photoUrl": "https://xxx.supabase.co/..." }

Response 200:  { "success": true, "data": { "id":"uuid", "date":"2026-03-09",
    "clockIn":"2026-03-09T09:02:00Z", "clockInMethod":"gps", "isRemote":false, "status":"normal" } }
Response 400:  { "success": false, "error": "您不在公司範圍內，請確認位置後重試，或選擇外勤打卡" }
Response 409:  { "success": false, "error": "今日已打上班卡" }
```

#### POST `/attendance/clock-out` — 下班打卡

```
Request: 同 clock-in 格式
Response 400:  { "success": false, "error": "尚未打上班卡，無法打下班卡" }
Response 409:  { "success": false, "error": "今日已打下班卡" }
```

#### GET `/attendance/today` — 取得當日打卡狀態

```
Response 200:
  { "success": true, "data": {
      "date": "2026-03-09",
      "clockIn": "2026-03-09T09:02:00Z",  // null 表示未打卡
      "clockOut": null,
      "clockInMethod": "gps",
      "clockOutMethod": null,
      "isRemote": false,
      "status": "normal"   // normal | late | early_leave | absent | not_clocked
  }}
```

#### GET `/attendance/monthly?year=2026&month=3` — 取得當月打卡列表

```
Response 200:
  { "success": true, "data": {
      "year": 2026, "month": 3,
      "records": [
        { "date":"2026-03-01", "clockIn":"2026-03-01T09:00:00Z",
          "clockOut":"2026-03-01T18:05:00Z", "status":"normal", "isRemote":false },
        { "date":"2026-03-05", "clockIn":"2026-03-05T09:18:00Z",
          "clockOut":"2026-03-05T18:02:00Z", "status":"late",   "isRemote":false }
      ]
  }}
```

### 6.4 假期餘額 API

#### GET `/leave-balances/me` — 查詢個人假期餘額

```
Query Params: ?year=2025 (選填，預設當年)
Request Header: Authorization: Bearer <accessToken>
Response 200:
  { "success": true, "data": [
      { "id":"uuid", "employeeId":"uuid", "leaveTypeId":"uuid",
        "year": 2025, "totalDays": 14, "usedDays": 3, "remainingDays": 11,
        "leaveType": { "id":"uuid", "name":"特休", "code":"ANNUAL" }
      }
  ]}
```

---

## 七、Dart 資料模型（完整定義）

```dart
// lib/core/models/employee.dart
class Employee {
  final String id;
  final String empNo;
  final String name;
  final int role;          // 1=管理員, 2=一般員工, 99=老闆
  final String? lineUserId;

  const Employee({
    required this.id, required this.empNo,
    required this.name, required this.role, this.lineUserId,
  });

  factory Employee.fromJson(Map<String, dynamic> json) => Employee(
    id: json['id'] as String,
    empNo: json['empNo'] as String,
    name: json['name'] as String,
    role: json['role'] as int,
    lineUserId: json['lineUserId'] as String?,
  );
}
```

```dart
// lib/core/models/today_attendance.dart
class TodayAttendance {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? clockInMethod;
  final String? clockOutMethod;
  final bool isRemote;
  final String status;    // normal | late | early_leave | absent | not_clocked

  const TodayAttendance({
    required this.date, this.clockIn, this.clockOut,
    this.clockInMethod, this.clockOutMethod,
    this.isRemote = false, this.status = 'not_clocked',
  });

  factory TodayAttendance.fromJson(Map<String, dynamic> json) => TodayAttendance(
    date: json['date'] as String,
    clockIn:  json['clockIn']  != null ? DateTime.parse(json['clockIn']  as String) : null,
    clockOut: json['clockOut'] != null ? DateTime.parse(json['clockOut'] as String) : null,
    clockInMethod:  json['clockInMethod']  as String?,
    clockOutMethod: json['clockOutMethod'] as String?,
    isRemote: json['isRemote'] as bool? ?? false,
    status:   json['status']   as String? ?? 'not_clocked',
  );
}
```

```dart
// lib/core/models/attendance_record.dart + monthly_attendance.dart
class AttendanceRecord {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? status;
  final bool isRemote;

  const AttendanceRecord({required this.date, this.clockIn, this.clockOut, this.status, this.isRemote = false});

  factory AttendanceRecord.fromJson(Map<String, dynamic> json) => AttendanceRecord(
    date:     json['date']     as String,
    clockIn:  json['clockIn']  != null ? DateTime.parse(json['clockIn']  as String) : null,
    clockOut: json['clockOut'] != null ? DateTime.parse(json['clockOut'] as String) : null,
    status:   json['status']   as String?,
    isRemote: json['isRemote'] as bool? ?? false,
  );
}

class MonthlyAttendance {
  final int year;
  final int month;
  final List<AttendanceRecord> records;

  const MonthlyAttendance({required this.year, required this.month, required this.records});

  factory MonthlyAttendance.fromJson(Map<String, dynamic> json) => MonthlyAttendance(
    year:    json['year']    as int,
    month:   json['month']   as int,
    records: (json['records'] as List<dynamic>)
        .map((r) => AttendanceRecord.fromJson(r as Map<String, dynamic>))
        .toList(),
  );
}
```

```dart
// lib/core/models/company_settings.dart
class CompanySettings {
  final double? lat;
  final double? lng;
  final double geoFenceRadius;  // 公尺，預設 100
  final String? wifiSsid;

  const CompanySettings({this.lat, this.lng, this.geoFenceRadius = 100, this.wifiSsid});

  factory CompanySettings.fromJson(Map<String, dynamic> json) => CompanySettings(
    lat:             (json['lat']             as num?)?.toDouble(),
    lng:             (json['lng']             as num?)?.toDouble(),
    geoFenceRadius:  (json['geoFenceRadius']  as num?)?.toDouble() ?? 100,
    wifiSsid:        json['wifiSsid']         as String?,
  );
}
```

---

## 八、核心程式碼骨架

### 8.1 AppConfig

```dart
// lib/core/config/app_config.dart
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',  // Android 模擬器用
  );

  // 填入 LINE Developer Console 的 Channel ID
  static const String lineChannelId = String.fromEnvironment(
    'LINE_CHANNEL_ID',
    defaultValue: '2009275631',
  );
}
```

### 8.2 DioClient + Providers

```dart
// lib/core/network/dio_client.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../config/app_config.dart';
import '../storage/secure_storage.dart';
import 'auth_interceptor.dart';

final tokenServiceProvider = Provider<TokenService>((ref) => TokenService());

final authenticatedDioProvider = Provider<Dio>((ref) {
  final tokenService = ref.read(tokenServiceProvider);
  final dio = Dio(BaseOptions(
    baseUrl: AppConfig.apiBaseUrl,
    connectTimeout: const Duration(seconds: 30),
    receiveTimeout: const Duration(seconds: 30),
    headers: {'Content-Type': 'application/json'},
  ));
  dio.interceptors.add(AuthInterceptor(dio: dio, tokenService: tokenService));
  return dio;
});
```

### 8.3 AuthState + AuthNotifier

```dart
// lib/features/auth/auth_notifier.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dio/dio.dart';
import 'package:flutter_line_sdk/flutter_line_sdk.dart';
import '../../core/config/app_config.dart';
import '../../core/models/employee.dart';
import '../../core/network/dio_client.dart';
import '../../core/storage/secure_storage.dart';

class LineLoginResult {
  final String status;       // 'success' | 'unbound'
  final String? tempToken;
  const LineLoginResult({required this.status, this.tempToken});
}

class AuthState {
  final bool isChecking;
  final bool isLoggedIn;
  final Employee? employee;

  const AuthState({this.isChecking = true, this.isLoggedIn = false, this.employee});

  AuthState copyWith({bool? isChecking, bool? isLoggedIn, Employee? employee}) => AuthState(
    isChecking: isChecking ?? this.isChecking,
    isLoggedIn: isLoggedIn ?? this.isLoggedIn,
    employee:   employee   ?? this.employee,
  );
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier(this._tokenService, this._dio) : super(const AuthState(isChecking: true)) {
    _checkStoredAuth();
  }

  final TokenService _tokenService;
  final Dio _dio;

  Future<void> _checkStoredAuth() async {
    final token = await _tokenService.getAccessToken();
    state = AuthState(isLoggedIn: token != null, isChecking: false);
  }

  Future<void> loginWithPassword({required String empNo, required String password}) async {
    final response = await _dio.post('/auth/login', data: {'empNo': empNo, 'password': password});
    final data = response.data['data'] as Map<String, dynamic>;
    await _tokenService.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    state = AuthState(
      isLoggedIn: true, isChecking: false,
      employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
    );
  }

  Future<LineLoginResult> loginWithLine() async {
    final result = await LineSDK.instance.login(scopes: ['profile', 'openid']);
    // flutter_line_sdk 2.x: access token 字串取得方式
    final lineAccessToken = result.accessToken.data.value;

    final response = await _dio.post('/auth/line/mobile', data: {'lineAccessToken': lineAccessToken});
    final data = response.data['data'] as Map<String, dynamic>;

    if (data['status'] == 'success') {
      await _tokenService.saveTokens(
        accessToken: data['accessToken'] as String,
        refreshToken: data['refreshToken'] as String,
      );
      state = AuthState(
        isLoggedIn: true, isChecking: false,
        employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
      );
      return const LineLoginResult(status: 'success');
    } else {
      return LineLoginResult(status: 'unbound', tempToken: data['tempToken'] as String);
    }
  }

  /// 使用 tempToken 完成 LINE 綁定（用另一個 Dio 避免 AccessToken 攔截器干擾）
  Future<void> bindLine({
    required String empNo,
    required String bindingCode,
    required String tempToken,
  }) async {
    final response = await Dio().post(
      '${AppConfig.apiBaseUrl}/auth/line/bind',
      data: {'empNo': empNo, 'bindingCode': bindingCode},
      options: Options(headers: {'Authorization': 'Bearer $tempToken'}),
    );
    final data = response.data['data'] as Map<String, dynamic>;
    await _tokenService.saveTokens(
      accessToken: data['accessToken'] as String,
      refreshToken: data['refreshToken'] as String,
    );
    state = AuthState(
      isLoggedIn: true, isChecking: false,
      employee: Employee.fromJson(data['employee'] as Map<String, dynamic>),
    );
  }

  Future<void> logout() async {
    try { await _dio.post('/auth/logout'); } catch (_) {}
    await _tokenService.clearTokens();
    state = const AuthState(isLoggedIn: false, isChecking: false);
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  return AuthNotifier(ref.read(tokenServiceProvider), ref.read(authenticatedDioProvider));
});
```

### 8.4 Attendance Providers + Service

```dart
// lib/features/clock_in/attendance_api.dart
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/company_settings.dart';
import '../../core/models/today_attendance.dart';
import '../../core/models/monthly_attendance.dart';
import '../../core/network/dio_client.dart';

// ── 公司設定（GPS 圍欄資訊）──────────────────────────────
final companySettingsProvider = FutureProvider<CompanySettings?>((ref) async {
  final dio = ref.read(authenticatedDioProvider);
  try {
    final response = await dio.get('/company');
    return CompanySettings.fromJson(response.data['data'] as Map<String, dynamic>);
  } catch (_) {
    return null;   // 取得失敗時不阻擋打卡流程
  }
});

// ── 當日打卡狀態 ────────────────────────────────────────
final todayAttendanceProvider = FutureProvider<TodayAttendance?>((ref) async {
  final dio = ref.read(authenticatedDioProvider);
  final response = await dio.get('/attendance/today');
  return TodayAttendance.fromJson(response.data['data'] as Map<String, dynamic>);
});

// ── 月曆資料（以 year, month tuple 為 key）──────────────
final monthlyAttendanceProvider =
    FutureProvider.family<MonthlyAttendance?, (int, int)>((ref, params) async {
  final dio = ref.read(authenticatedDioProvider);
  final (year, month) = params;
  final response = await dio.get(
    '/attendance/monthly',
    queryParameters: {'year': year, 'month': month},
  );
  return MonthlyAttendance.fromJson(response.data['data'] as Map<String, dynamic>);
});

// ── 打卡 Service ─────────────────────────────────────────
class AttendanceApiService {
  AttendanceApiService(this._dio);
  final Dio _dio;

  Future<void> clockIn({
    required String method,
    double? lat,
    double? lng,
    String? wifiSsid,
    bool isRemote = false,
    String? photoUrl,
  }) async {
    await _dio.post('/attendance/clock-in', data: {
      'method': method,
      if (lat      != null) 'lat':      lat,
      if (lng      != null) 'lng':      lng,
      if (wifiSsid != null) 'wifiSsid': wifiSsid,
      'isRemote': isRemote,
      if (photoUrl != null) 'photoUrl': photoUrl,
    });
  }

  Future<void> clockOut({
    required String method,
    double? lat,
    double? lng,
    String? wifiSsid,
    bool isRemote = false,
    String? photoUrl,
  }) async {
    await _dio.post('/attendance/clock-out', data: {
      'method': method,
      if (lat      != null) 'lat':      lat,
      if (lng      != null) 'lng':      lng,
      if (wifiSsid != null) 'wifiSsid': wifiSsid,
      'isRemote': isRemote,
      if (photoUrl != null) 'photoUrl': photoUrl,
    });
  }
}

final attendanceServiceProvider = Provider<AttendanceApiService>((ref) {
  return AttendanceApiService(ref.read(authenticatedDioProvider));
});
```

### 8.5 GoRouter（含 Auth Redirect）

```dart
// lib/router/app_router.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../features/auth/auth_notifier.dart';
import '../features/auth/presentation/login_screen.dart';
import '../features/auth/presentation/line_bind_screen.dart';
import '../features/clock_in/presentation/checkin_screen.dart';
import '../features/attendance/presentation/attendance_calendar_screen.dart';
import '../features/profile/presentation/profile_screen.dart';
import '../shared/widgets/main_scaffold.dart';

/// Riverpod 的 GoRouter refreshListenable 橋接器
class RouterNotifier extends ChangeNotifier {
  RouterNotifier(this._ref) {
    _ref.listen<AuthState>(authProvider, (_, __) => notifyListeners());
  }
  final Ref _ref;

  String? redirect(BuildContext context, GoRouterState state) {
    final authState = _ref.read(authProvider);
    if (authState.isChecking) return null;   // 等待 Token 初始化完成

    final isLoggedIn  = authState.isLoggedIn;
    final onLoginPath = state.matchedLocation == '/login' ||
                        state.matchedLocation.startsWith('/line-bind');

    if (!isLoggedIn && !onLoginPath) return '/login';
    if ( isLoggedIn && state.matchedLocation == '/login') return '/home';
    return null;
  }
}

final routerProvider = Provider<GoRouter>((ref) {
  final notifier = RouterNotifier(ref);
  return GoRouter(
    initialLocation: '/home',
    refreshListenable: notifier,
    redirect: notifier.redirect,
    routes: [
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      GoRoute(
        path: '/line-bind',
        builder: (context, state) => LineBindScreen(tempToken: state.extra as String),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) =>
            MainScaffold(navigationShell: navigationShell),
        branches: [
          StatefulShellBranch(routes: [
            GoRoute(path: '/home', builder: (_, __) => const CheckinScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/calendar', builder: (_, __) => const AttendanceCalendarScreen()),
          ]),
          StatefulShellBranch(routes: [
            GoRoute(path: '/profile', builder: (_, __) => const ProfileScreen()),
          ]),
        ],
      ),
    ],
  );
});
```

### 8.6 MainScaffold（底部導覽列）

```dart
// lib/shared/widgets/main_scaffold.dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

class MainScaffold extends StatelessWidget {
  const MainScaffold({required this.navigationShell, super.key});
  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: navigationShell.currentIndex,
        onTap: (index) => navigationShell.goBranch(
          index,
          initialLocation: index == navigationShell.currentIndex,
        ),
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.fingerprint),    label: '打卡'),
          BottomNavigationBarItem(icon: Icon(Icons.calendar_month), label: '出勤紀錄'),
          BottomNavigationBarItem(icon: Icon(Icons.person),         label: '個人'),
        ],
      ),
    );
  }
}
```

### 8.7 ProfileScreen（簡易版）

```dart
// lib/features/profile/presentation/profile_screen.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/auth_notifier.dart';

class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final employee = ref.watch(authProvider).employee;
    return Scaffold(
      appBar: AppBar(title: const Text('個人')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (employee != null)
            ListTile(
              leading: const CircleAvatar(child: Icon(Icons.person)),
              title:    Text(employee.name),
              subtitle: Text('員工編號：${employee.empNo}'),
            ),
          const Divider(),
          ListTile(
            leading:  const Icon(Icons.logout, color: Colors.red),
            title:    const Text('登出', style: TextStyle(color: Colors.red)),
            onTap: () => ref.read(authProvider.notifier).logout(),
          ),
        ],
      ),
    );
  }
}
```

### 8.8 main.dart（進入點）

```dart
// lib/main.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_line_sdk/flutter_line_sdk.dart';
import 'core/config/app_config.dart';
import 'router/app_router.dart';

// Firebase 需在 flutterfire configure 後取消以下兩行的注解
// import 'package:firebase_core/firebase_core.dart';
// import 'firebase_options.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Phase 2 啟用：LINE SDK 初始化（需在 build.gradle 設定 line_channel_id）
  await LineSDK.instance.setup(AppConfig.lineChannelId);

  // Phase 5+ 啟用：Firebase FCM（需先執行 flutterfire configure）
  // await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);

  runApp(const ProviderScope(child: AttendanceApp()));
}

class AttendanceApp extends ConsumerWidget {
  const AttendanceApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);

    // 在 Auth 初始化完成前顯示 SplashScreen
    final authState = ref.watch(authProvider);
    if (authState.isChecking) {
      return const MaterialApp(
        home: Scaffold(body: Center(child: CircularProgressIndicator())),
      );
    }

    return MaterialApp.router(
      title: '差勤管理系統',
      routerConfig: router,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: Colors.blue),
        useMaterial3: true,
      ),
    );
  }
}
```

---

## 九、平台設定清單

### 9.1 Android（必做）

**`android/app/build.gradle`**：

```gradle
android {
    compileSdkVersion 34
    defaultConfig {
        applicationId "com.yourcompany.attendance_app"
        minSdkVersion 23        // LINE SDK 要求 >= 23
        targetSdkVersion 34
        versionCode flutterVersionCode.toInteger()
        versionName flutterVersionName
        // LINE SDK Channel ID
        manifestPlaceholders += [line_channel_id: "2009275631"]
    }
}
```

**`android/app/src/main/AndroidManifest.xml`**（`<manifest>` 層級加入權限）：

```xml
<!-- 網路 -->
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<!-- GPS 打卡 -->
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<!-- Wi-Fi SSID（打卡驗證）-->
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />
<!-- 外勤拍照 -->
<uses-permission android:name="android.permission.CAMERA" />
```

### 9.2 iOS（在 MacBook Pro 上執行）

**`ios/Runner/Info.plist`**：

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>差勤系統需要您的位置資訊以完成打卡作業</string>
<key>NSCameraUsageDescription</key>
<string>外勤打卡時需要拍攝現場照片作為佐證</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>上傳請假附件時需要存取相簿</string>
<!-- LINE Login URL Scheme -->
<key>CFBundleURLTypes</key>
<array>
  <dict>
    <key>CFBundleURLSchemes</key>
    <array>
      <string>line3rdp.$(PRODUCT_BUNDLE_IDENTIFIER)</string>
    </array>
  </dict>
</array>
<key>LSApplicationQueriesSchemes</key>
<array><string>lineauth2</string></array>
```

---

## 十、開發執行指令

```powershell
# 安裝依賴
flutter pub get

# 執行（Android 模擬器）
flutter run `
  --dart-define=API_URL=http://10.0.2.2:3000/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631 `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# 執行（實體 Android 裝置，需先 adb reverse）
adb reverse tcp:3000 tcp:3000
# macOS zsh/bash 寫法（續行請用反斜線）
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# Windows PowerShell 寫法（續行用反引號 `）
flutter run `
  --dart-define=API_URL=http://localhost:3000/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631 `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com

# 建置 APK（測試用）
flutter build apk --dart-define=API_URL=https://attendance-api.onrender.com/api/v1 `
  --dart-define=LINE_CHANNEL_ID=2009275631 `
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**VS Code `.vscode/launch.json`**（放在 Flutter 專案根目錄）：

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Android 模擬器",
      "type": "dart",
      "request": "launch",
      "program": "lib/main.dart",
      "args": [
        "--dart-define=API_URL=http://10.0.2.2:3000/api/v1",
        "--dart-define=LINE_CHANNEL_ID=2009275631",
        "--dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com"
      ]
    },
    {
      "name": "實體 Android 裝置",
      "type": "dart",
      "request": "launch",
      "program": "lib/main.dart",
      "args": [
        "--dart-define=API_URL=http://localhost:3000/api/v1",
        "--dart-define=LINE_CHANNEL_ID=2009275631",
        "--dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com"
      ]
    }
  ]
}
```

---

## 十一、建置順序（新專案從零開始）

### Phase 2 建置步驟

````
1. 建立專案
   flutter create --org com.yourcompany attendance_app
   cd attendance_app

2. 更新 pubspec.yaml（加入所有依賴）

3. 建立目錄結構（mkdir -p lib/core/{config,network,storage,models} ...）

4. 實作各檔案（依照本 CLAUDE.md + Flutter_APP_Development.md）
   a. AppConfig → DioClient → TokenService → AuthInterceptor
   b. 資料模型（Employee, TodayAttendance, MonthlyAttendance, CompanySettings）
   c. AuthNotifier + authProvider
   d. LoginScreen → LineBindScreen
   e. GoRouter + MainScaffold
   f. main.dart

5. 平台設定

   **Android（Windows 上操作）：**
   - android/app/build.gradle: minSdkVersion 23, line_channel_id manifest placeholder
   - android/app/src/main/AndroidManifest.xml: INTERNET, ACCESS_FINE_LOCATION, ACCESS_WIFI_STATE, CAMERA 權限

   **iOS（MacBook Pro 上操作， Windows 可先編輯 xml 再透過 git 同步）：**
   - ios/Runner/Info.plist: NSLocationWhenInUseUsageDescription、NSCameraUsageDescription、NSPhotoLibraryUsageDescription
   - ios/Runner/Info.plist: LINE Login URL Scheme（CFBundleURLSchemes: line3rdp.$(PRODUCT_BUNDLE_IDENTIFIER)）

6. 執行測試

   **Android 模擬器（Windows PowerShell）：**
   ```powershell
   flutter run `
     --dart-define=API_URL=http://10.0.2.2:3000/api/v1 `
     --dart-define=LINE_CHANNEL_ID=2009275631 `
     --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
````

**iOS 模擬器（MacBook Pro，無需 -d 參數）：**

```bash
open -a Simulator
flutter run \
  --dart-define=API_URL=http://localhost:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

**iOS 實機（MacBook Pro，需 -d 參數 + Mac 區域 IP）：**

```bash
mac_ip=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)
echo "Mac IP: $mac_ip"

flutter run -d 00008120-001E090A3C87C01E \
  --dart-define=API_URL=http://$mac_ip:3000/api/v1 \
  --dart-define=LINE_CHANNEL_ID=2009275631 \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=175926956913-28v783buhf3hj283lo66bm0qick25et5.apps.googleusercontent.com
```

```

### Phase 3 建置步驟（接 Phase 2）

```

7. pubspec.yaml 確認已有: geolocator, network_info_plus, image_picker, table_calendar

8. 實作打卡相關
   a. LocationService（GPS 定位）
   b. AttendanceApiService + Providers（companySettingsProvider, todayAttendanceProvider, monthlyAttendanceProvider）
   c. CheckinScreen（打卡頁，大圓形按鈕 + GPS 狀態顯示）
   d. AttendanceCalendarScreen（月曆頁）

9. 權限設定確認
   - Android：AndroidManifest.xml 確認已有 ACCESS_FINE_LOCATION、ACCESS_WIFI_STATE、CAMERA 權限
   - iOS：Info.plist 確認已有 NSLocationWhenInUseUsageDescription、NSCameraUsageDescription

10. 測試三種打卡路徑：GPS 打卡、Wi-Fi 打卡、外勤打卡

```

---

## 十二、重要注意事項

| 事項 | 說明 |
|------|------|
| LINE SDK 版本 | `flutter_line_sdk ^2.3.6`，access token 取值：`result.accessToken.data.value` |
| Firebase | Phase 2-3 不需要 FCM，main.dart 中 Firebase 初始化已注解，Phase 5 再啟用 |
| 模擬器 API URL | 必須用 `10.0.2.2` 不能用 `localhost`（模擬器內 localhost 指向模擬器自身）|
| 實機 API 連線 | 需執行 `adb reverse tcp:3000 tcp:3000`，讓 USB 轉發 port |
| LINE 登入測試 | 必須用實體手機（安裝 LINE App），模擬器無法測試 LINE OAuth |
| GPS 權限 | Android 13+ 需在 runtime 請求 `ACCESS_FINE_LOCATION` |
| AuthInterceptor | Refresh Token 失效時 `clearTokens()`，GoRouter 的 `refreshListenable` 偵測到 auth 狀態改變後自動導向 `/login`|
| 資料模型 | 未使用 code generation（無需 `build_runner`），直接 `fromJson` 手寫 |

---

## 十三、詳細程式碼範本

以下程式碼已在本目錄的 `Flutter_APP_Development.md` 中詳細說明：

- **TokenService**（flutter_secure_storage）→ 第 3.2 節
- **AuthInterceptor**（Dio 自動 refresh）→ 第 3.3 節
- **LoginScreen** UI → 第 3.4 節
- **LineBindScreen** UI → 第 3.5 節
- **LocationService**（GPS geolocator）→ 第 5.2 節
- **CheckinScreen** 完整 UI（大圓形按鈕 + 動畫）→ 第 5.3 節
- **RemoteCheckinService**（拍照 + 上傳）→ 第 5.4 節
- **AttendanceCalendarScreen**（月曆）→ 第 6.2 節
- **無 GPS 權限防呆** → 第 7.1 節
- **無網路防呆** → 第 7.3 節
- **Phase 2 + 3 完成檢核清單** → 第 8 節
```
