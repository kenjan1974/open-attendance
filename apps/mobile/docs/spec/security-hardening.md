# 安全性強化規格

> 對應 improvement-plan-overview.md #1–3、#7–8

---

## 1. 明文傳輸（Critical）

### 問題

| 檔案                                       | 位置       | 問題                                                |
| ------------------------------------------ | ---------- | --------------------------------------------------- |
| `android/app/src/main/AndroidManifest.xml` | line 24    | `android:usesCleartextTraffic="true"` 全域允許 HTTP |
| `ios/Runner/Info.plist`                    | line 70–74 | `NSAllowsArbitraryLoads: true` 全域停用 ATS         |
| `lib/core/config/app_config.dart`          | line 6     | 預設 API URL 為 `http://10.0.2.2:3000/api/v1`       |

帳密、JWT、refresh token、LINE temp token、位置座標、外勤照片上傳，均可能明文傳輸。

### 修改方案

**Android**：移除 `usesCleartextTraffic="true"`，改用 network security config 限定 debug 例外：

```xml
<!-- android/app/src/main/AndroidManifest.xml -->
<application
    android:networkSecurityConfig="@xml/network_security_config"
    ...>
```

```xml
<!-- android/app/src/main/res/xml/network_security_config.xml -->
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <debug-overrides>
    <trust-anchors>
      <certificates src="system" />
      <certificates src="user" />
    </trust-anchors>
    <!-- 僅 debug build 允許模擬器 cleartext -->
    <domain includeSubdomains="false">10.0.2.2</domain>
  </debug-overrides>
</network-security-config>
```

**iOS**：移除 `NSAllowsArbitraryLoads`，改為只允許 localhost debug 例外：

```xml
<key>NSAppTransportSecurity</key>
<dict>
  <key>NSAllowsLocalNetworking</key>
  <true/>
  <!-- 正式環境不加任何 exception，強制 HTTPS -->
</dict>
```

**AppConfig**：Release build 啟動時拒絕 http URL：

```dart
// lib/core/config/app_config.dart
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );

  static void assertSecureInRelease() {
    assert(() => true, ''); // debug 不檢查
    if (!kDebugMode && apiBaseUrl.startsWith('http://')) {
      throw StateError('Release build 不允許使用 HTTP API URL');
    }
  }
}
```

在 `main()` 呼叫 `AppConfig.assertSecureInRelease()`。

---

## 2. Auth Refresh Concurrency（High）

### 問題

`auth_interceptor.dart` 用 `bool _isRefreshing` 防止重複 refresh，但並發 401 時第 2 個以後的 request 直接呼叫 `handler.next(err)` 失敗，不會等待第 1 個 refresh 完成後重試。可能導致隨機登出或資料載入失敗。

### 修改方案

改用 shared `Completer` queue：refresh 進行中時，後續 401 request 加入等待佇列；refresh 成功後一併重試，失敗則全部清 token。

```dart
// lib/core/network/auth_interceptor.dart
class AuthInterceptor extends Interceptor {
  final Dio dio;
  final TokenService tokenService;

  Completer<String?>? _refreshCompleter;
  final _pendingRequests = <({RequestOptions options, ErrorInterceptorHandler handler})>[];

  AuthInterceptor({required this.dio, required this.tokenService});

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) async {
    final token = await tokenService.getAccessToken();
    if (token != null) options.headers['Authorization'] = 'Bearer $token';
    handler.next(options);
  }

  @override
  void onError(DioException err, ErrorInterceptorHandler handler) async {
    if (err.response?.statusCode != 401) {
      handler.next(err);
      return;
    }

    // 已有 refresh 在進行，加入等待佇列
    if (_refreshCompleter != null) {
      _pendingRequests.add((options: err.requestOptions, handler: handler));
      final newToken = await _refreshCompleter!.future;
      if (newToken != null) {
        err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
        try {
          handler.resolve(await dio.fetch(err.requestOptions));
        } catch (e) {
          handler.next(err);
        }
      } else {
        handler.next(err);
      }
      return;
    }

    // 啟動 refresh
    _refreshCompleter = Completer<String?>();
    final refreshToken = await tokenService.getRefreshToken();

    if (refreshToken == null) {
      await tokenService.clearTokens();
      _completeRefresh(null);
      handler.next(err);
      return;
    }

    try {
      final response = await Dio().post(
        '${AppConfig.apiBaseUrl}/auth/refresh',
        options: Options(headers: {'Authorization': 'Bearer $refreshToken'}),
      );
      final newToken = response.data['data']['accessToken'] as String;
      await tokenService.saveTokens(accessToken: newToken, refreshToken: refreshToken);

      _completeRefresh(newToken);

      err.requestOptions.headers['Authorization'] = 'Bearer $newToken';
      handler.resolve(await dio.fetch(err.requestOptions));
    } catch (_) {
      await tokenService.clearTokens();
      _completeRefresh(null);
      handler.next(err);
    }
  }

  void _completeRefresh(String? token) {
    _refreshCompleter?.complete(token);
    _refreshCompleter = null;
  }
}
```

---

## 3. FCM Device Token 生命週期（High）

### 問題

- `fcm_service.dart`：`_isInitialized = true` 後不再重新 init，換帳號後 FCM token 不重新註冊。
- `auth_notifier.dart logout()`：只清 JWT token，未向後端 deregister device token，前帳號仍可收到通知。

### 修改方案

**登出時 deregister：**

```dart
// lib/features/auth/auth_notifier.dart
Future<void> logout() async {
  try {
    // 先 deregister FCM，再登出（token 還有效）
    final fcmService = _ref.read(fcmServiceProvider);
    await fcmService.deregisterToken();
  } catch (_) {}

  try {
    await _dio.post('/auth/logout');
  } catch (_) {}

  await _tokenService.clearTokens();
  state = const AuthState(isLoggedIn: false, isChecking: false);
}
```

**FcmService 加入 deregister 與 reset：**

```dart
// lib/core/services/fcm_service.dart
Future<void> deregisterToken() async {
  try {
    final token = await FirebaseMessaging.instance.getToken();
    if (token == null) return;
    final dio = _ref.read(authenticatedDioProvider);
    await dio.delete('/auth/device', data: {'fcmToken': token});
  } catch (e) {
    debugPrint('[FCM] deregister 失敗: $e');
  }
}

void reset() {
  _isInitialized = false;
  _initializing = null;
}
```

**每次登入成功後重新 init：**

```dart
// auth_notifier.dart loginWithPassword / loginWithLine / bindLine 成功後
final fcmService = _ref.read(fcmServiceProvider);
fcmService.reset();
unawaited(fcmService.init()); // 非同步，不阻塞登入流程
```

> 後端需提供 `DELETE /auth/device` endpoint（body: `{ fcmToken }`）。

---

## 4. 測試 GPS 資訊外洩（Medium）

### 問題

`checkin_screen.dart` line 629 的 `[測試] GPS 詳細資訊` container 顯示公司座標、手機座標、SSID、距離，在正式環境不應對用戶顯示。

### 修改方案

以 `kDebugMode` 條件包裹，release build 自動隱藏：

```dart
// lib/features/clock_in/presentation/checkin_screen.dart
import 'package:flutter/foundation.dart';

// 在 build 方法中
if (kDebugMode) ...[
  const SizedBox(height: 8),
  Container(
    // ... 測試 GPS 資訊 container
  ),
],
```

### 完成紀錄（2026-04-27）

- 已於 CheckinScreen 拆分時將測試資訊移至 `presentation/widgets/debug_gps_info.dart`。
- `location_status_card.dart` 只在 `kDebugMode` 下顯示 `DebugGpsInfo`，release build 不顯示公司座標、手機座標、SSID 與距離。

---

## 5. 外勤照片載入（Medium）

### 問題

`attendance_calendar_screen.dart` line 104 使用 `Image.network(photoUrl)` 直接載入 Supabase 照片 URL，沒有：

1. 附授權標頭（若 Supabase bucket 為 private）
2. Domain 白名單限制

### 修改方案

若 Supabase bucket 設為 **public**（目前推測是），主要風險是 URL 外洩而非授權問題，可加 domain 驗證：

```dart
Widget _buildPhotoWidget(String url) {
  // 只允許 Supabase 專案 domain
  final uri = Uri.tryParse(url);
  if (uri == null || !uri.host.endsWith('.supabase.co')) {
    return const Icon(Icons.broken_image, color: Colors.grey);
  }
  return Image.network(url, ...);
}
```

若 bucket 改為 **private**，需改用帶授權標頭的 Dio 下載後轉 `Image.memory`，或改用 Supabase signed URL：

```dart
// 請後端提供 signed URL（有效期 1 小時）或直接在 API response 回傳 signed URL
// GET /attendance/monthly 的 photoUrl 欄位改為已簽名的 URL
```

長期建議：將 bucket 設為 private，由 API 回傳 signed URL，避免照片 URL 可被任意轉發。
