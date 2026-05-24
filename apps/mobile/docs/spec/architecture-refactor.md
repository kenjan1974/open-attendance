# 架構重構與品質改善規格

> 對應 improvement-plan-overview.md #4–6、#9–20

---

## 1. Server Date Provider（High）

### 問題

`leave_request_form_screen.dart:66`、`overtime_request_form_screen.dart:38`、`makeup_request_form_screen.dart:74` 的 `_resolveEffectiveToday()` 在 `todayAttendanceProvider` 尚未載入時 fallback `DateTime.now()`，違反 CLAUDE.md「日期限制以 server date 為準」規則。

### 修改方案

建立專用 `serverDateProvider`，強制等待，未取得前顯示 loading 而非 fallback：

```dart
// lib/core/providers/server_date_provider.dart
final serverDateProvider = FutureProvider<DateTime>((ref) async {
  final attendance = await ref.watch(todayAttendanceProvider.future);
  if (attendance == null) throw Exception('無法取得 server date');
  return DateUtils.dateOnly(DateTime.parse(attendance.date));
});
```

表單 Widget 改為：

```dart
// 使用 AsyncValue 明確處理三種狀態，不允許 fallback
final serverDateAsync = ref.watch(serverDateProvider);

return serverDateAsync.when(
  loading: () => const Center(child: CircularProgressIndicator()),
  error: (e, _) => ErrorRetry(
    message: '無法取得伺服器日期，請重試',
    onRetry: () => ref.invalidate(serverDateProvider),
  ),
  data: (today) => _buildForm(today),
);
```

---

## 2. CheckinScreen 拆分（High）

### 問題

`checkin_screen.dart` 共 942 行，單一 Widget 混合：GPS 定位、Wi-Fi SSID 讀取、地理圍欄判定、外勤拍照上傳、打卡 API 呼叫、多種錯誤轉譯、多種 UI 狀態顯示。

### 目標結構

```
lib/features/clock_in/
├── application/
│   ├── clock_in_notifier.dart       # StateNotifier：打卡狀態機（loading/idle/success/error）
│   └── location_eligibility_service.dart  # 圍欄判定純邏輯（可單元測試）
├── data/
│   └── attendance_api.dart          # 已有，API 呼叫
├── presentation/
│   ├── checkin_screen.dart          # 組合頁面，< 200 行
│   ├── widgets/
│   │   ├── clock_button.dart        # 大圓形打卡按鈕 + 動畫
│   │   ├── location_status_card.dart # GPS/Wi-Fi 狀態顯示
│   │   ├── remote_clock_sheet.dart  # 外勤打卡 bottom sheet
│   │   └── debug_gps_info.dart      # kDebugMode 才顯示的測試資訊
│   └── exempt_screen.dart           # 免打卡員工專屬畫面
```

### 各模組職責

**`LocationEligibilityService`**（純 Dart，可測試）：

```dart
class LocationEligibilityResult {
  final bool canClock;
  final bool gpsInFence;
  final bool ssidMatch;
  final double? distanceMeters;
  final ClockMethod suggestedMethod; // gps | wifi | remote
}

class LocationEligibilityService {
  LocationEligibilityResult evaluate({
    required Position? position,
    required String? currentSsid,
    required CompanySettings settings,
  });
}
```

**`ClockInNotifier`**（StateNotifier）：

```dart
class ClockInState {
  final AsyncValue<TodayAttendance?> today;
  final LocationEligibilityResult? eligibility;
  final bool isProcessing;
  final String? errorMessage;
}

class ClockInNotifier extends StateNotifier<ClockInState> {
  Future<void> clockIn(ClockMethod method, {String? photoUrl});
  Future<void> clockOut(ClockMethod method, {String? photoUrl});
  Future<void> refresh();
}
```

**`CheckinScreen`**（重構後）：消費 `ClockInNotifier`，只負責 layout 組合，不含業務邏輯。

### 完成紀錄（2026-04-27）

- `checkin_screen.dart` 由 933 行拆至 189 行，保留頁面組合、refresh 與 SnackBar 顯示。
- 新增 `application/location_eligibility_service.dart`，集中 GPS / Wi-Fi / 圍欄判定，並補 `test/unit/location_eligibility_service_test.dart`。
- 新增 `application/clock_in_notifier.dart` 與 `application/checkin_flow_controller.dart`，收斂打卡狀態、辦公室打卡、外勤拍照上傳與 API 呼叫流程。
- 新增 `presentation/widgets/` 下的打卡按鈕、位置狀態、Debug GPS、離線狀態、免打卡與今日打卡時間 widgets。
- `[測試] GPS 詳細資訊` 已移至 `DebugGpsInfo` 並以 `kDebugMode` 包住，release build 不顯示。
- 驗證：`flutter analyze`、`flutter test` 通過。

---

## 3. 測試覆蓋補強（High）

### 問題

`test/widget_test.dart` import `package:shimmer/main.dart`，測試完全無效，flutter test 通過 1 個但覆蓋率為 0%。

### 修改方案

**Step 1：修正現有測試檔（立即可做）**

```dart
// test/widget_test.dart
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('placeholder - 待補充實際測試', () {
    expect(true, isTrue);
  });
}
```

**Step 2：補充核心單元測試（Sprint 2）**

優先補以下測試，回報率最高：

```
test/
├── unit/
│   ├── auth_interceptor_test.dart       # refresh concurrency 邏輯
│   ├── location_eligibility_test.dart   # 圍欄判定（#2 拆分後可測）
│   ├── server_date_provider_test.dart   # fallback 禁止驗證
│   └── api_parser_test.dart             # _extractListData 邊界條件
├── widget/
│   └── clock_button_test.dart           # 按鈕啟用/禁用狀態
```

---

## 4. Profile Screen API 耦合（Medium）

### 問題

`profile_screen.dart:249` 直接讀取 `authenticatedDioProvider` 呼叫 `PATCH /auth/password`、`DELETE /auth/line`，UI 層直接依賴 API endpoint。

### 修改方案

在 `AuthNotifier` 加入方法：

```dart
// lib/features/auth/auth_notifier.dart
Future<void> changePassword({
  required String currentPassword,
  required String newPassword,
}) async {
  await _dio.patch('/auth/password', data: {
    'currentPassword': currentPassword,
    'newPassword': newPassword,
  });
}

Future<void> unbindLine() async {
  await _dio.delete('/auth/line');
  final meRes = await _dio.get('/auth/me');
  final emp = Employee.fromJson(meRes.data['data'] as Map<String, dynamic>);
  state = state.copyWith(employee: emp);
}
```

`ProfileScreen` 改為呼叫 `ref.read(authProvider.notifier).changePassword(...)` 及 `unbindLine()`，移除 UI 層的 Dio import。

---

## 5. Router Extra 安全轉型（Medium）

### 問題

`app_router.dart:55` 使用 `state.extra as String`，若 deep link 或通知跳轉缺少 `extra` 時會 crash。

### 修改方案

加入 null 檢查並導回安全頁面：

```dart
GoRoute(
  path: '/line-bind',
  builder: (context, state) {
    final token = state.extra;
    if (token is! String || token.isEmpty) {
      // extra 無效，導回登入頁
      return const LoginScreen();
    }
    return LineBindScreen(tempToken: token);
  },
),
```

對使用 `(int, int)?` 轉型的 route 同樣加入 null guard：

```dart
builder: (context, state) {
  final extra = state.extra as (int, int)?;
  final now = DateTime.now();
  final year = extra?.$1 ?? now.year;
  final month = extra?.$2 ?? now.month;
  return MonthlyReportScreen(year: year, month: month);
},
```

---

## 6. 錯誤處理統一（Medium）

### 問題

`checkin_screen.dart:465` 用 `toString().contains('今日已打上班卡')` 判斷業務錯誤，後端訊息異動就誤判。

### 修改方案

後端 error response 格式：`{ "success": false, "error": "...", "code": "ALREADY_CLOCKED_IN" }`

在 API service 層將 `code` 轉為 enum：

```dart
// lib/core/models/api_error.dart
enum ApiErrorCode {
  alreadyClockedIn('ALREADY_CLOCKED_IN'),
  alreadyClockedOut('ALREADY_CLOCKED_OUT'),
  notClockedIn('NOT_CLOCKED_IN'),
  outOfFence('OUT_OF_FENCE'),
  wifiMismatch('WIFI_MISMATCH'),
  unknown('UNKNOWN');

  const ApiErrorCode(this.code);
  final String code;

  static ApiErrorCode fromString(String? code) =>
      values.firstWhere((e) => e.code == code, orElse: () => unknown);
}

class ApiException implements Exception {
  final ApiErrorCode code;
  final String message;
  const ApiException({required this.code, required this.message});
}
```

在 `AuthInterceptor.onError` 或各 service 中解析並拋出 `ApiException`，UI 層 switch on `code` 而非 contains 字串。

> 需與後端確認是否已有 `code` 欄位，若無需後端配合補充。

---

## 7. API Parser 統一（Medium）

### 問題

`_extractListData` 分別定義在 `requests_api.dart:12` 與 `approvals_api.dart:8`，邏輯重複；遇到未知 response shape 時靜默回空陣列，難以察覺 API contract 變更。

### 修改方案

```dart
// lib/core/network/api_helpers.dart
List<Map<String, dynamic>> extractListData(
  Response<dynamic> response, {
  bool throwOnUnexpected = false,
}) {
  final payload = response.data['data'];
  final rawList = switch (payload) {
    List<dynamic> _ => payload,
    Map<String, dynamic> map => map['data'] as List<dynamic>? ?? const [],
    _ => null,
  };

  if (rawList == null) {
    if (throwOnUnexpected) {
      throw FormatException('API response shape 異常: ${response.realUri}');
    }
    return const [];
  }

  return rawList.whereType<Map<String, dynamic>>().toList(growable: false);
}
```

兩個 api 檔案改 import 此 helper，移除各自的重複函式。

---

## 8. Detail Screen 重複邏輯（Medium）

### 問題

`request_detail_screen.dart` 與 `approval_detail_screen.dart` 重複大量狀態標籤、審核步驟顯示邏輯，新增狀態時需改兩處。

### 修改方案

抽出共用 widgets：

```dart
// lib/shared/widgets/request_status_badge.dart
// lib/shared/widgets/approval_steps_timeline.dart
// lib/shared/widgets/request_info_section.dart
```

兩個 detail screen 改為組合這些 shared widgets，各自只保留 action button（取消申請 vs 審核通過/拒絕）差異。

---

## 9. 清單分頁（Medium）

### 問題

`GET /leave-requests`、`GET /overtime-requests`、`GET /makeup-requests`、`GET /approvals` 無分頁參數。

### 修改方案

**短期（前端）**：加入 query param `limit=50`，避免一次載入全部：

```dart
final res = await dio.get('/leave-requests', queryParameters: {'limit': 50});
```

**長期（前後端協作）**：實作 cursor-based 或 offset 分頁，前端 provider 改為 `AsyncNotifier` 支援 load more。後端需提供：

```json
{
  "data": [...],
  "meta": { "total": 200, "page": 1, "pageSize": 20, "hasMore": true }
}
```

---

## 10. Structured Logging（Medium）

### 問題

`fcm_service.dart:102`、`checkin_screen.dart:142` 等地方錯誤只用 `debugPrint`，release build 無法追蹤。

### 修改方案

引入輕量 logger（`package:logger` 或 Firebase Crashlytics）：

```dart
// lib/core/services/app_logger.dart
import 'package:flutter/foundation.dart';

class AppLogger {
  static void error(String tag, Object error, [StackTrace? stack]) {
    if (kDebugMode) debugPrint('[$tag] ERROR: $error\n$stack');
    // TODO Sprint 3: 接入 Firebase Crashlytics
    // FirebaseCrashlytics.instance.recordError(error, stack, reason: tag);
  }

  static void warn(String tag, String message) {
    if (kDebugMode) debugPrint('[$tag] WARN: $message');
  }
}
```

各地 `debugPrint` 錯誤改用 `AppLogger.error(...)`，方便後續接入 Crashlytics。

---

## 11. 依賴升級（Medium）

執行 `flutter pub outdated` 後需升級的套件（以 2026-04-25 為準）：

| 套件                          | 目前   | 可升至  | 注意事項                                             |
| ----------------------------- | ------ | ------- | ---------------------------------------------------- |
| `flutter_local_notifications` | ^18.x  | ^21.0.0 | 查 CHANGELOG，Android channel API 有 breaking change |
| `network_info_plus`           | ^7.0.0 | ^8.1.0  | 確認 Wi-Fi SSID API 無異動                           |
| `@playwright/test` (npm)      | 1.58.2 | 1.59.1  | 小版更新，無 breaking change                         |

實作結果（2026-04-25）：

- `flutter_local_notifications` 已升至 `^21.0.0`，並同步改用 v21 named-parameter API。
- `@playwright/test` 已升至 `^1.59.1`。
- `network_info_plus` 8.x 目前與 `flutter_secure_storage_windows` 的 `win32` constraint 衝突：`network_info_plus >=8.0.0` 需要 `win32 ^6.0.0`，但 `flutter_secure_storage 10.0.0` 透過 Windows 子套件鎖定 `win32 ^5.5.4`；`flutter_secure_storage ^11.0.0` 目前不存在，因此暫留 `network_info_plus ^7.0.0`，避免留下無法 `flutter pub get` 的依賴圖。

升級前在 `dev` branch 執行：

```bash
flutter pub upgrade --major-versions
flutter analyze
flutter test
```

---

## 12. Template 清理（Low）

### 問題

- `lib/main.dart` 保留 Flutter template 的 `MyHomePage` class（目前未被使用）
- `test/widget_test.dart` import `package:shimmer/main.dart`（外部套件範例，非本 App）

### 修改方案

- 刪除 `main.dart` 中的 `MyHomePage`、`MyHomePageState`、`_counter` 等 template 殘留
- `widget_test.dart` 改為 #3 節的 placeholder test

---

## 13. 通知批次已讀（Low）

### 問題

`notifications_screen.dart:26` 的「全部已讀」逐筆 `await dio.put('/notifications/$id/read')`，通知多時耗時長且中途失敗狀態難處理。

### 修改方案

請後端提供 `PUT /notifications/read-all` endpoint。前端改為單一請求：

```dart
Future<void> markAllAsRead() async {
  await dio.put('/notifications/read-all');
  ref.invalidate(notificationsProvider);
}
```

若後端暫時無法配合，前端改為 `Future.wait()` 並行而非逐筆 await，減少總耗時。

---

## 14. Provider AutoDispose（Low）

### 問題

`attendance_api.dart:36` 的 `monthlyAttendanceProvider` 是 `FutureProvider.family`，未加 `autoDispose`；用戶瀏覽多個月份後 cache 持續累積。

### 修改方案

```dart
// lib/features/clock_in/attendance_api.dart
final monthlyAttendanceProvider =
    FutureProvider.autoDispose.family<MonthlyAttendance?, (int, int)>((ref, params) async {
  // ...
});
```

若需要跨頁面保留 cache，可加 `keepAlive`：

```dart
ref.keepAlive(); // 在 provider body 中呼叫，保留當前月份
```

---

## 15. 清理未使用依賴（Low）

執行 `flutter pub deps --no-dev` 並對照 `lib/` import，確認以下套件是否實際使用：

| 套件                   | 疑慮                       | 確認方式                                     |
| ---------------------- | -------------------------- | -------------------------------------------- |
| `retrofit`             | 未見 `@RestApi` annotation | `grep -r "RestApi\|@GET\|@POST" lib/`        |
| `flutter_screenutil`   | 未見 `ScreenUtil` 使用     | `grep -r "ScreenUtil\|\.w\b\|\.h\b" lib/`    |
| `cached_network_image` | 照片用 `Image.network`     | `grep -r "CachedNetworkImage" lib/`          |
| `geocoding`            | 打卡不需反查地址           | `grep -r "placemarkFromCoordinates" lib/`    |
| `url_launcher`         | 確認是否有外部連結         | `grep -r "launchUrl\|launch(" lib/`          |
| `json_serializable`    | 無 `build_runner` 流程     | `grep -r "JsonSerializable\|\.g\.dart" lib/` |

確認未使用後從 `pubspec.yaml` 移除，縮小供應鏈面積與 app size。
