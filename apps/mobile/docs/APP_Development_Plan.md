# 差勤管理 APP — 後續開發規劃書

> 此檔保留 Flutter 細部規劃與範例；跨專案現況請先看 `../../docs/current-state.md`。

> **版本：** v1.0（2026-03-18）
> **範圍：** Phase 4（申請單）、Phase 5（通知 + 個人完善）、Phase 6（異常 + 報表）
> **前置條件：** Phase 2（登入）、Phase 3（打卡）已完成，詳見 `Flutter_APP_Development.md`
> **後端狀態：** API Phase 3 已完成，請假/加班/補卡申請單、簽核引擎、通知系統已就緒

---

## 目錄

1. [現況與目標](#1-現況與目標)
2. [Phase 4-A：申請單模組（請假/加班/補卡）](#2-phase-4-a申請單模組)
3. [Phase 4-B：假期餘額與申請記錄查詢](#3-phase-4-b假期餘額與申請記錄查詢)
4. [Phase 5-A：FCM 推播通知整合](#4-phase-5-afcm-推播通知整合)
5. [Phase 5-B：通知中心頁面](#5-phase-5-b通知中心頁面)
6. [Phase 5-C：個人資料頁完善](#6-phase-5-c個人資料頁完善)
7. [Phase 6-A：出勤異常列表與快速補卡](#7-phase-6-a出勤異常列表與快速補卡)
8. [Phase 6-B：月報表摘要](#8-phase-6-b月報表摘要)
9. [資料模型（新增）](#9-資料模型新增)
10. [Riverpod Provider 總表（新增）](#10-riverpod-provider-總表新增)
11. [後端 API 合約（Phase 4-6 新增）](#11-後端-api-合約phase-4-6-新增)
12. [UI 設計規範](#12-ui-設計規範)
13. [實作優先順序與依賴](#13-實作優先順序與依賴)

---

## 1. 現況與目標

### 1.1 已完成功能（Phase 2-3）

| Phase | 功能                              | 狀態 |
| ----- | --------------------------------- | ---- |
| 2     | 帳密登入（empNo + password）      | ✅   |
| 2     | LINE OAuth 2.0 登入               | ✅   |
| 2     | JWT Access/Refresh Token 自動換簽 | ✅   |
| 2     | LINE 帳號綁定（掃碼綁定流程）     | ✅   |
| 3     | GPS 定位打卡（上班/下班）         | ✅   |
| 3     | Wi-Fi SSID 打卡                   | ✅   |
| 3     | 外勤拍照打卡                      | ✅   |
| 3     | 打卡頁：實時距離顯示、圍欄判斷    | ✅   |
| 3     | 月曆出勤紀錄頁                    | ✅   |

### 1.2 後端已就緒的新 API（Phase 3 後端）

後端 API 現已提供以下端點，APP 可直接串接：

| 模組 | 端點                                | 說明                 |
| ---- | ----------------------------------- | -------------------- |
| 請假 | POST/GET `/leave-requests`          | 提交/查詢請假申請    |
| 請假 | PUT `/leave-requests/:id/cancel`    | 撤銷待審請假單       |
| 加班 | POST/GET `/overtime-requests`       | 提交/查詢加班申請    |
| 加班 | PUT `/overtime-requests/:id/cancel` | 撤銷待審加班單       |
| 補卡 | POST/GET `/makeup-requests`         | 提交/查詢補卡申請    |
| 補卡 | PUT `/makeup-requests/:id/cancel`   | 撤銷待審補卡單       |
| 假別 | GET `/leave-types`                  | 取得可申請的假別清單 |
| 餘額 | GET `/leave-balances?year=YYYY`     | 查詢個人假期餘額     |
| 通知 | GET `/notifications`                | 個人通知列表         |
| 通知 | GET `/notifications/unread-count`   | 未讀數量             |
| 通知 | PUT `/notifications/:id/read`       | 標記已讀             |

### 1.3 主要頁面與路由規劃（新增後）

```
底部導覽列（5 個分頁）：
/home          → 打卡頁（已有）
/requests      → 申請單（新增）
/calendar      → 出勤紀錄（已有）
/notifications → 通知中心（新增）
/profile       → 個人（已有，擴充）
```

---

## 2. Phase 4-A：申請單模組

### 2.1 申請單首頁（RequestsScreen）

**路由：** `/requests`

**頁面結構：**

- Tab 1「請假申請」：顯示我的請假單列表 + 新增按鈕
- Tab 2「加班申請」：顯示我的加班單列表 + 新增按鈕
- Tab 3「補卡申請」：顯示我的補卡單列表 + 新增按鈕

**申請單列表 Card 顯示：**

```
┌─────────────────────────────────────┐
│ 病假  [待審核]                       │
│ 2026-03-20 ~ 2026-03-21（2天）      │
│ 申請人：王小明  申請時間：2026-03-18  │
└─────────────────────────────────────┘
```

**狀態顏色：**

- 待審核 `pending` → 橙色 `Colors.orange`
- 已核准 `approved` → 綠色 `Colors.green`
- 已駁回 `rejected` → 紅色 `Colors.red`
- 已撤銷 `cancelled` → 灰色 `Colors.grey`

**互動：**

- 點擊 Card → 導向詳情頁（顯示簽核步驟進度）
- pending 狀態 → 顯示「撤銷申請」按鈕
- 右下角 FloatingActionButton → 開啟新增申請 BottomSheet

---

### 2.2 請假申請 BottomSheet（LeaveRequestFormSheet）

**欄位：**

| 欄位               | 元件                        | 備註                                |
| ------------------ | --------------------------- | ----------------------------------- |
| 假別               | DropdownButton\<LeaveType\> | 從 `/leave-types` 取得              |
| 請假單位           | SegmentedButton             | 依假別的 `minUnit` 決定選項         |
| 起始日期           | DatePicker                  | 不可選過去日                        |
| 結束日期           | DatePicker                  | 不可早於起始日                      |
| 起始時間（小時假） | TimePicker                  | `minUnit == 'hour'` 才顯示          |
| 結束時間（小時假） | TimePicker                  | `minUnit == 'hour'` 才顯示          |
| 原因               | TextField                   | 選填                                |
| 附件（若假別需要） | Image Picker                | `requiresAttachment == true` 才顯示 |

**驗證邏輯（前端初步）：**

- 特休（`code == 'annual_leave'`）：顯示剩餘天數，若不足則提示
- 小時假：自動計算時數 = endTime - startTime
- 天假/半天假：計算工作天數（扣除假日）

**提交後：**

- 成功 → `ref.invalidate(leaveRequestsProvider)` 重刷列表，顯示成功 SnackBar
- 失敗 → 顯示後端回傳的錯誤訊息

---

### 2.3 加班申請 BottomSheet（OvertimeRequestFormSheet）

**欄位：**

| 欄位     | 元件            | 備註                             |
| -------- | --------------- | -------------------------------- |
| 加班日期 | DatePicker      | 只能選未來日期                   |
| 加班類型 | SegmentedButton | 假日 / 颱風（假日/颱風才需申請） |
| 起始時間 | TimePicker      |                                  |
| 結束時間 | TimePicker      | 自動計算時數                     |
| 原因     | TextField       | 選填                             |

**日期限制：** 只允許選 weekend / holiday（後端判斷），若選工作日後端會 400。

---

### 2.4 補卡申請 BottomSheet（MakeupRequestFormSheet）

**欄位：**

| 欄位     | 元件            | 備註            |
| -------- | --------------- | --------------- |
| 補卡日期 | DatePicker      | 只能選 3 天內   |
| 補卡類型 | SegmentedButton | 上班卡 / 下班卡 |
| 補卡時間 | TimePicker      |                 |
| 原因     | TextField       | 建議填寫        |

**常見使用場景：** 從月曆頁的缺卡異常快速跳轉，預帶日期與類型。

---

### 2.5 申請單詳情頁（RequestDetailScreen）

**路由：** `/requests/:type/:id`（type = leave / overtime / makeup）

**頁面內容：**

```
┌─────────────────────────────────────┐
│  請假申請單                   [已核准]│
├─────────────────────────────────────┤
│  假別：特別休假                       │
│  日期：2026-03-20 ~ 2026-03-21      │
│  時數：16 小時（2 天）               │
│  原因：家庭旅遊                       │
├─────────────────────────────────────┤
│  簽核進度                            │
│  ✅ Step 1：直屬主管 李大華           │
│     2026-03-18 14:30 核准            │
│     備註：同意                        │
│                                      │
│  ⏳ Step 2：老闆 張老闆（進行中）    │
├─────────────────────────────────────┤
│  [撤銷申請]（pending 才顯示）         │
└─────────────────────────────────────┘
```

---

## 3. Phase 4-B：假期餘額與申請記錄查詢

### 3.1 假期餘額卡片（LeaveBalanceCard）

位置：個人頁（ProfileScreen）下方，或申請頁首部

**顯示格式：**

```
┌──────────────┬──────────────┬──────────────┐
│  特別休假     │  病假         │  事假         │
│  10.5 / 14   │  25 / 30     │  5 / 14       │
│  剩餘 3.5 天  │  剩餘 5 天    │  剩餘 9 天    │
└──────────────┴──────────────┴──────────────┘
```

**資料來源：** `GET /leave-balances?year=2026`

---

## 4. Phase 5-A：FCM 推播通知整合

### 4.1 套件安裝

```yaml
# pubspec.yaml 新增
firebase_core: ^3.6.0
firebase_messaging: ^15.1.3
```

### 4.2 FlutterFire 設定（Windows 端執行）

```powershell
# 全域安裝 FlutterFire CLI
dart pub global activate flutterfire_cli

# 在 Flutter 專案根目錄執行（需先在 Firebase Console 建立 Android/iOS App）
flutterfire configure
# → 自動生成 lib/firebase_options.dart
# → 自動更新 android/app/google-services.json
```

### 4.3 main.dart 整合

```dart
// lib/main.dart（在現有基礎上新增）
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'firebase_options.dart';

// 背景訊息處理（top-level function，不能是 class method）
@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  // 後台收到通知時只記錄，UI 更新在 foreground handler 處理
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);
  await LineSDK.instance.setup(AppConfig.lineChannelId);
  runApp(const ProviderScope(child: AttendanceApp()));
}
```

### 4.4 FCM Token 管理 Service

```dart
// lib/core/services/fcm_service.dart
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../network/dio_client.dart';

class FcmService {
  FcmService(this._ref);
  final Ref _ref;

  /// 登入成功後呼叫：取得 FCM Token 並回傳給後端
  Future<void> registerDeviceToken() async {
    final messaging = FirebaseMessaging.instance;

    // 請求通知權限（iOS 需要，Android 13+ 需要）
    final settings = await messaging.requestPermission(
      alert: true, badge: true, sound: true,
    );
    if (settings.authorizationStatus == AuthorizationStatus.denied) return;

    final token = await messaging.getToken();
    if (token == null) return;

    try {
      final dio = _ref.read(authenticatedDioProvider);
      await dio.post('/auth/device', data: {
        'fcmToken': token,
        'platform': 'android',  // TODO: 根據平台動態判斷
      });
    } catch (_) {
      // 不阻擋登入流程，靜默失敗
    }
  }

  /// 設定前景通知處理（App 在前台收到推播時）
  void setupForegroundHandler(void Function(RemoteMessage) onMessage) {
    FirebaseMessaging.onMessage.listen(onMessage);
  }

  /// Token 刷新時重新上傳
  void setupTokenRefreshHandler() {
    FirebaseMessaging.instance.onTokenRefresh.listen((newToken) async {
      try {
        final dio = _ref.read(authenticatedDioProvider);
        await dio.post('/auth/device', data: {
          'fcmToken': newToken,
          'platform': 'android',
        });
      } catch (_) {}
    });
  }
}

final fcmServiceProvider = Provider<FcmService>((ref) => FcmService(ref));
```

### 4.5 登入後自動註冊 FCM Token

在 `AuthNotifier.loginWithPassword()` 和 `AuthNotifier.loginWithLine()` 成功後：

```dart
// features/auth/auth_notifier.dart（修改）
// 登入成功後立即呼叫
await ref.read(fcmServiceProvider).registerDeviceToken();
```

### 4.6 前景通知觸發 Badge 更新

App 在前台時收到推播 → 刷新通知未讀數：

```dart
// lib/shared/widgets/main_scaffold.dart（修改）
// 在 initState / ConsumerStatefulWidget 中設定
ref.read(fcmServiceProvider).setupForegroundHandler((message) {
  ref.invalidate(unreadNotificationCountProvider);  // 重刷未讀數
});
```

---

## 5. Phase 5-B：通知中心頁面

### 5.1 路由

**路由：** `/notifications`

### 5.2 通知列表頁（NotificationsScreen）

**頁面結構：**

```
AppBar：
  標題：通知中心
  右側按鈕：「全部已讀」

通知列表（ListView）：
  每筆通知 Card：
  ┌─────────────────────────────────────┐
  │ 🔔 [未讀藍點]                        │
  │ 您的請假申請已核准                    │
  │ 特別休假 2026-03-20 ~ 2026-03-21    │
  │ 2026-03-18 14:35                    │
  └─────────────────────────────────────┘
```

**互動：**

- 點擊通知 → 標記已讀，導向對應申請單詳情頁
- 下拉重整（RefreshIndicator）

### 5.3 底部導覽 Badge（未讀數顯示）

```dart
// lib/shared/widgets/main_scaffold.dart
// 在通知 Tab 圖標上顯示 Badge
Badge(
  isLabelVisible: unreadCount > 0,
  label: Text('$unreadCount'),
  child: const Icon(Icons.notifications),
)
```

**Provider：**

```dart
// 每 60 秒自動刷新未讀數
final unreadNotificationCountProvider = StreamProvider<int>((ref) async* {
  while (true) {
    final dio = ref.read(authenticatedDioProvider);
    try {
      final res = await dio.get('/notifications/unread-count');
      yield res.data['data']['count'] as int;
    } catch (_) {
      yield 0;
    }
    await Future.delayed(const Duration(seconds: 60));
  }
});
```

---

## 6. Phase 5-C：個人資料頁完善

### 6.1 ProfileScreen 改版

現有 ProfileScreen 只有「員工基本資訊 + 登出」，需要擴充：

```
個人頁（ProfileScreen）：

┌─────────────────────────────────────┐
│  👤 王小明                            │
│  EMP001 ｜ 業務部 ｜ 員工              │
│  到職：2024-01-01                    │
└─────────────────────────────────────┘

假期餘額（LeaveBalanceCard）

設定清單：
  └ LINE 綁定狀態（已綁 / 未綁，導向綁定頁）
  └ 修改密碼
  └ 通知設定
  └ 登出
```

### 6.2 修改密碼頁（ChangePasswordScreen）

**路由：** `/profile/change-password`

**欄位：**

- 目前密碼
- 新密碼（至少 8 字元，含英數）
- 確認新密碼

**API：** `PATCH /employees/me/password`（後端待實作）

---

## 7. Phase 6-A：出勤異常列表與快速補卡

### 7.1 月曆頁整合異常標示

在現有 `AttendanceCalendarScreen` 中，對有異常的日期加上顏色標示：

| 狀態          | 標示顏色   |
| ------------- | ---------- |
| `normal`      | 綠色圓點   |
| `late`        | 橙色圓點   |
| `early_leave` | 黃色圓點   |
| `absent`      | 紅色圓點   |
| `not_clocked` | 灰色空心圓 |

### 7.2 日期詳情 BottomSheet（CalendarDayDetailSheet）

點擊月曆中的日期 → 展開當日詳情：

```
┌─────────────────────────────────────┐
│  2026-03-15（週五）         [遲到]  │
├─────────────────────────────────────┤
│  上班：09:42（遲到 12 分鐘）         │
│  下班：18:05                        │
│  打卡方式：GPS                       │
├─────────────────────────────────────┤
│  [申請補卡]   [查看詳情]             │
└─────────────────────────────────────┘
```

**「申請補卡」快速通道：**

- 預帶日期（當選取日）
- 預帶類型（根據缺少的打卡決定 clock_in / clock_out）
- 開啟 MakeupRequestFormSheet

### 7.3 異常摘要卡片（本月統計）

在月曆頁頂部顯示本月摘要：

```
本月出勤摘要（2026-03）：
正常 12天 ｜ 遲到 2次 ｜ 缺卡 1次 ｜ 請假 2天
```

---

## 8. Phase 6-B：月報表摘要

### 8.1 月報表資料來源

**API：** `GET /attendance/monthly?year=YYYY&month=M`（已有）

### 8.2 月報表頁面（MonthlyReportScreen）

**路由：** `/calendar/report`（月曆頁右上角按鈕）

**內容：**

```
2026 年 3 月 出勤報表

出勤天數：    14 天
正常打卡：    12 天
遲到：        2 次（累計 35 分鐘）
早退：        0 次
缺卡：        1 次
外勤：        3 次

加班時數：    8 小時
已請假：      特休 2 天、病假 0.5 天
```

---

## 9. 資料模型（新增）

### 9.1 LeaveType

```dart
// lib/core/models/leave_type.dart
class LeaveType {
  final String id;
  final String name;
  final String? code;           // 'annual_leave', 'sick_leave', ...
  final int? maxDays;           // null = 無限制
  final String minUnit;         // 'hour' | 'half_day' | 'day'
  final double minUnitValue;
  final String payType;         // 'full' | 'half' | 'unpaid'
  final bool needsApproval;
  final bool isBackendGranted;
  final bool requiresAttachment;
  final bool isActive;
  final int sortOrder;

  const LeaveType({
    required this.id, required this.name,
    this.code, this.maxDays,
    required this.minUnit, required this.minUnitValue,
    required this.payType, required this.needsApproval,
    required this.isBackendGranted, required this.requiresAttachment,
    required this.isActive, required this.sortOrder,
  });

  factory LeaveType.fromJson(Map<String, dynamic> json) => LeaveType(
    id:                 json['id'] as String,
    name:               json['name'] as String,
    code:               json['code'] as String?,
    maxDays:            json['maxDays'] as int?,
    minUnit:            json['minUnit'] as String? ?? 'day',
    minUnitValue:       (json['minUnitValue'] as num?)?.toDouble() ?? 1.0,
    payType:            json['payType'] as String? ?? 'full',
    needsApproval:      json['needsApproval'] as bool? ?? true,
    isBackendGranted:   json['isBackendGranted'] as bool? ?? false,
    requiresAttachment: json['requiresAttachment'] as bool? ?? false,
    isActive:           json['isActive'] as bool? ?? true,
    sortOrder:          json['sortOrder'] as int? ?? 0,
  );
}
```

### 9.2 LeaveRequest

```dart
// lib/core/models/leave_request.dart
class ApprovalStep {
  final String? approverId;
  final String? approverName;
  final String? status;       // 'pending' | 'approved' | 'rejected'
  final DateTime? approvedAt;
  final String? note;

  const ApprovalStep({
    this.approverId, this.approverName,
    this.status, this.approvedAt, this.note,
  });
}

class LeaveRequest {
  final String id;
  final String leaveTypeId;
  final String? leaveTypeName;
  final String startDate;
  final String endDate;
  final String? startTime;
  final String? endTime;
  final String unit;           // 'hour' | 'half_day' | 'day'
  final double hours;
  final String? reason;
  final String overallStatus;  // 'pending' | 'approved' | 'rejected' | 'cancelled'
  final ApprovalStep? step1;
  final ApprovalStep? step2;
  final DateTime createdAt;

  const LeaveRequest({
    required this.id, required this.leaveTypeId, this.leaveTypeName,
    required this.startDate, required this.endDate,
    this.startTime, this.endTime,
    required this.unit, required this.hours, this.reason,
    required this.overallStatus,
    this.step1, this.step2,
    required this.createdAt,
  });

  factory LeaveRequest.fromJson(Map<String, dynamic> json) {
    final step1Data = json['step1ApproverId'] != null
        ? ApprovalStep(
            approverId:   json['step1ApproverId']  as String?,
            approverName: (json['step1Approver'] as Map?)? ['name'] as String?,
            status:       json['step1Status']      as String?,
            approvedAt:   json['step1At'] != null
                ? DateTime.parse(json['step1At'] as String) : null,
            note:         json['step1Note']        as String?,
          )
        : null;
    final step2Data = json['step2ApproverId'] != null
        ? ApprovalStep(
            approverId:   json['step2ApproverId']  as String?,
            approverName: (json['step2Approver'] as Map?)? ['name'] as String?,
            status:       json['step2Status']      as String?,
            approvedAt:   json['step2At'] != null
                ? DateTime.parse(json['step2At'] as String) : null,
            note:         json['step2Note']        as String?,
          )
        : null;

    return LeaveRequest(
      id:            json['id']            as String,
      leaveTypeId:   json['leaveTypeId']   as String,
      leaveTypeName: (json['leaveType'] as Map?)? ['name'] as String?,
      startDate:     json['startDate']     as String,
      endDate:       json['endDate']       as String,
      startTime:     json['startTime']     as String?,
      endTime:       json['endTime']       as String?,
      unit:          json['unit']          as String? ?? 'day',
      hours:         (json['hours']        as num).toDouble(),
      reason:        json['reason']        as String?,
      overallStatus: json['overallStatus'] as String,
      step1:         step1Data,
      step2:         step2Data,
      createdAt:     DateTime.parse(json['createdAt'] as String),
    );
  }
}
```

### 9.3 OvertimeRequest

```dart
// lib/core/models/overtime_request.dart
class OvertimeRequest {
  final String id;
  final String date;
  final String startTime;
  final String endTime;
  final double hours;
  final String? reason;
  final String overtimeType;   // 'weekday' | 'weekend' | 'holiday' | 'typhoon'
  final String overallStatus;
  final ApprovalStep? step1;
  final ApprovalStep? step2;
  final DateTime createdAt;

  const OvertimeRequest({
    required this.id, required this.date,
    required this.startTime, required this.endTime,
    required this.hours, this.reason,
    required this.overtimeType, required this.overallStatus,
    this.step1, this.step2, required this.createdAt,
  });

  factory OvertimeRequest.fromJson(Map<String, dynamic> json) => OvertimeRequest(
    id:           json['id']           as String,
    date:         json['date']         as String,
    startTime:    json['startTime']    as String,
    endTime:      json['endTime']      as String,
    hours:        (json['hours'] as num).toDouble(),
    reason:       json['reason']       as String?,
    overtimeType: json['overtimeType'] as String,
    overallStatus: json['overallStatus'] as String,
    createdAt:    DateTime.parse(json['createdAt'] as String),
  );
}
```

### 9.4 MakeupRequest

```dart
// lib/core/models/makeup_request.dart
class MakeupRequest {
  final String id;
  final String date;
  final String makeupTime;
  final String type;           // 'clock_in' | 'clock_out'
  final String? reason;
  final String overallStatus;
  final ApprovalStep? step1;
  final DateTime createdAt;

  const MakeupRequest({
    required this.id, required this.date,
    required this.makeupTime, required this.type,
    this.reason, required this.overallStatus,
    this.step1, required this.createdAt,
  });

  factory MakeupRequest.fromJson(Map<String, dynamic> json) => MakeupRequest(
    id:           json['id']           as String,
    date:         json['date']         as String,
    makeupTime:   json['makeupTime']   as String,
    type:         json['type']         as String,
    reason:       json['reason']       as String?,
    overallStatus: json['overallStatus'] as String,
    createdAt:    DateTime.parse(json['createdAt'] as String),
  );
}
```

### 9.5 LeaveBalance

```dart
// lib/core/models/leave_balance.dart
class LeaveBalance {
  final String id;
  final String leaveTypeId;
  final String? leaveTypeName;
  final String? leaveTypeCode;
  final int year;
  final double totalDays;
  final double usedDays;
  final double remainingDays;

  const LeaveBalance({
    required this.id, required this.leaveTypeId,
    this.leaveTypeName, this.leaveTypeCode,
    required this.year, required this.totalDays,
    required this.usedDays, required this.remainingDays,
  });

  factory LeaveBalance.fromJson(Map<String, dynamic> json) => LeaveBalance(
    id:             json['id']           as String,
    leaveTypeId:    json['leaveTypeId']  as String,
    leaveTypeName:  (json['leaveType'] as Map?)? ['name']  as String?,
    leaveTypeCode:  (json['leaveType'] as Map?)? ['code']  as String?,
    year:           json['year']         as int,
    totalDays:      (json['totalDays']   as num).toDouble(),
    usedDays:       (json['usedDays']    as num).toDouble(),
    remainingDays:  (json['remainingDays'] as num).toDouble(),
  );
}
```

### 9.6 NotificationItem

```dart
// lib/core/models/notification_item.dart
class NotificationItem {
  final String id;
  final String messageType;       // 'approval_request' | 'approved' | 'rejected' | 'cancelled'
  final String? contentSummary;
  final String? referenceType;    // 'leave' | 'overtime' | 'makeup'
  final String? referenceId;
  final bool isRead;
  final DateTime createdAt;

  const NotificationItem({
    required this.id, required this.messageType,
    this.contentSummary, this.referenceType, this.referenceId,
    required this.isRead, required this.createdAt,
  });

  factory NotificationItem.fromJson(Map<String, dynamic> json) => NotificationItem(
    id:             json['id']             as String,
    messageType:    json['messageType']    as String,
    contentSummary: json['contentSummary'] as String?,
    referenceType:  json['referenceType']  as String?,
    referenceId:    json['referenceId']    as String?,
    isRead:         json['isRead']         as bool? ?? false,
    createdAt:      DateTime.parse(json['createdAt'] as String),
  );
}
```

---

## 10. Riverpod Provider 總表（新增）

| Provider                          | 類型                                     | 說明               |
| --------------------------------- | ---------------------------------------- | ------------------ |
| `leaveTypesProvider`              | `FutureProvider<List<LeaveType>>`        | 取得有效假別清單   |
| `leaveRequestsProvider`           | `FutureProvider<List<LeaveRequest>>`     | 我的請假單列表     |
| `overtimeRequestsProvider`        | `FutureProvider<List<OvertimeRequest>>`  | 我的加班單列表     |
| `makeupRequestsProvider`          | `FutureProvider<List<MakeupRequest>>`    | 我的補卡單列表     |
| `leaveBalancesProvider`           | `FutureProvider<List<LeaveBalance>>`     | 今年假期餘額       |
| `notificationsProvider`           | `FutureProvider<List<NotificationItem>>` | 通知列表           |
| `unreadNotificationCountProvider` | `StreamProvider<int>`                    | 未讀數（60s 輪詢） |
| `fcmServiceProvider`              | `Provider<FcmService>`                   | FCM 服務           |

---

## 11. 後端 API 合約（Phase 4-6 新增）

### 11.1 請假申請

#### POST `/leave-requests`

```
Request:
{
  "leaveTypeId": "uuid",
  "startDate": "2026-03-20",
  "endDate": "2026-03-21",
  "unit": "day",
  "hours": 16,
  "reason": "家庭旅遊"
}
Response 201: { "success": true, "data": { LeaveRequest } }
Response 400: { "success": false, "error": "假期餘額不足" }
Response 400: { "success": false, "error": "部門尚未設定主管，無法送審" }
```

#### GET `/leave-requests`

```
Query: ?page=1&limit=10&status=pending
Response 200: { "success": true, "data": [...], "meta": { total, page, limit } }
```

#### PUT `/leave-requests/:id/cancel`

```
Response 200: { "success": true, "data": { LeaveRequest } }
Response 400: { "success": false, "error": "只有待審核的申請單才能撤銷" }
```

### 11.2 加班申請

#### POST `/overtime-requests`

```
Request:
{
  "date": "2026-03-22",
  "startTime": "09:00",
  "endTime": "17:00",
  "hours": 8,
  "overtimeType": "weekend",
  "reason": "趕專案"
}
Response 201: { "success": true, "data": { OvertimeRequest } }
Response 400: { "success": false, "error": "只能申請假日或颱風天加班" }
```

### 11.3 補卡申請

#### POST `/makeup-requests`

```
Request:
{
  "date": "2026-03-17",
  "makeupTime": "09:05",
  "type": "clock_in",
  "reason": "忘記打卡"
}
Response 201: { "success": true, "data": { MakeupRequest } }
Response 400: { "success": false, "error": "只能申請 3 天內的補卡" }
```

### 11.4 假期餘額

#### GET `/leave-balances?year=2026`

```
Response 200:
{ "success": true, "data": [
  { "id":"uuid", "leaveTypeId":"uuid",
    "leaveType": { "name":"特別休假", "code":"annual_leave" },
    "year": 2026, "totalDays": 14, "usedDays": 3.5, "remainingDays": 10.5 },
  ...
]}
```

### 11.5 通知

#### GET `/notifications?page=1&limit=20`

```
Response 200:
{ "success": true, "data": [ { NotificationItem } ], "meta": { total, page, limit } }
```

#### GET `/notifications/unread-count`

```
Response 200: { "success": true, "data": { "count": 3 } }
```

#### PUT `/notifications/:id/read`

```
Response 200: { "success": true, "data": { NotificationItem } }
```

---

## 12. UI 設計規範

### 12.1 色彩系統

```dart
// lib/core/theme/app_theme.dart
class AppColors {
  static const primary     = Color(0xFF1677FF);  // 主色（與 Admin 一致）
  static const success     = Color(0xFF52C41A);
  static const warning     = Color(0xFFFAAD14);
  static const error       = Color(0xFFFF4D4F);
  static const pending     = Color(0xFFFA8C16);
  static const background  = Color(0xFFF5F5F5);
  static const cardBg      = Color(0xFFFFFFFF);

  // 出勤狀態色
  static const normal      = Color(0xFF52C41A);
  static const late        = Color(0xFFFA8C16);
  static const earlyLeave  = Color(0xFFFADB14);
  static const absent      = Color(0xFFFF4D4F);
  static const notClocked  = Color(0xFFBFBFBF);
}
```

### 12.2 申請狀態 Badge

```dart
// lib/shared/widgets/status_badge.dart
class StatusBadge extends StatelessWidget {
  final String status;
  static const _labels = {
    'pending':   '待審核',
    'approved':  '已核准',
    'rejected':  '已駁回',
    'cancelled': '已撤銷',
  };
  static const _colors = {
    'pending':   AppColors.pending,
    'approved':  AppColors.success,
    'rejected':  AppColors.error,
    'cancelled': AppColors.notClocked,
  };
  ...
}
```

### 12.3 頁面動線圖

```
登入頁 ──→ 打卡頁（首頁）
                ↓
         ┌──────┴──────┐
         ▼             ▼
      月曆頁         申請單頁
         │             │
         ▼             ▼
     日期詳情       申請詳情
         │             │
         ▼             │
     快速補卡 ─────────┘

個人頁：
  └─ 假期餘額
  └─ LINE 綁定
  └─ 修改密碼
  └─ 登出

通知頁：
  └─ 點擊通知 → 對應申請單詳情
```

---

## 13. 實作優先順序與依賴

```
Phase 4-A（必做）：申請單模組
   ├── Step 1：資料模型（LeaveType/LeaveRequest/OvertimeRequest/MakeupRequest）
   ├── Step 2：API Service（RequestsApiService）+ Providers
   ├── Step 3：RequestsScreen + Tab 結構
   ├── Step 4：請假申請 BottomSheet（最複雜，含假別下拉 + 時間計算）
   ├── Step 5：加班申請 BottomSheet
   ├── Step 6：補卡申請 BottomSheet
   └── Step 7：申請單詳情頁（RequestDetailScreen）

Phase 4-B（配套）：假期餘額
   └── Step 8：LeaveBalance 模型 + Provider + LeaveBalanceCard

Phase 5-A（重要）：FCM 推播
   ├── Step 9：FlutterFire 設定（需 Firebase Console 操作）
   └── Step 10：FcmService + 登入後自動上傳 Token

Phase 5-B（配套）：通知中心
   ├── Step 11：NotificationItem 模型 + Provider
   ├── Step 12：NotificationsScreen
   └── Step 13：底部導覽 Badge（未讀數）

Phase 5-C（配套）：個人頁完善
   └── Step 14：ProfileScreen 改版 + 假期餘額卡片

Phase 6-A（加值）：月曆異常整合
   ├── Step 15：CalendarDayDetailSheet（含快速補卡跳轉）
   └── Step 16：本月出勤摘要卡片

Phase 6-B（加值）：月報表
   └── Step 17：MonthlyReportScreen

底部導覽更新（Phase 4-A 完成後）：
   └── Step 18：新增「申請單」和「通知」Tab
```

### 13.1 估計工時

| Phase    | 功能                         | 估計工時    |
| -------- | ---------------------------- | ----------- |
| 4-A      | 申請單模組（3種申請 + 詳情） | 4-6 天      |
| 4-B      | 假期餘額                     | 0.5 天      |
| 5-A      | FCM 推播                     | 1-2 天      |
| 5-B      | 通知中心                     | 1-2 天      |
| 5-C      | 個人頁完善                   | 1 天        |
| 6-A      | 月曆異常整合                 | 1-2 天      |
| 6-B      | 月報表                       | 1 天        |
| **合計** |                              | **9-15 天** |

---

## 附錄 A：目錄結構（完整擴充後）

```
lib/
├── core/
│   ├── config/app_config.dart
│   ├── models/
│   │   ├── employee.dart              ✅
│   │   ├── today_attendance.dart      ✅
│   │   ├── attendance_record.dart     ✅
│   │   ├── monthly_attendance.dart    ✅
│   │   ├── company_settings.dart      ✅
│   │   ├── leave_type.dart            🆕 Phase 4-A
│   │   ├── leave_request.dart         🆕 Phase 4-A
│   │   ├── overtime_request.dart      🆕 Phase 4-A
│   │   ├── makeup_request.dart        🆕 Phase 4-A
│   │   ├── leave_balance.dart         🆕 Phase 4-B
│   │   └── notification_item.dart     🆕 Phase 5-B
│   ├── network/
│   │   ├── dio_client.dart            ✅
│   │   └── auth_interceptor.dart      ✅
│   ├── storage/
│   │   └── secure_storage.dart        ✅
│   ├── services/
│   │   ├── location_service.dart      ✅
│   │   └── fcm_service.dart           🆕 Phase 5-A
│   └── theme/
│       └── app_theme.dart             🆕
├── features/
│   ├── auth/                          ✅
│   ├── clock_in/                      ✅
│   ├── attendance/                    ✅
│   ├── profile/                       ✅（Phase 5-C 擴充）
│   ├── requests/                      🆕 Phase 4-A
│   │   ├── requests_api_service.dart
│   │   └── presentation/
│   │       ├── requests_screen.dart
│   │       ├── request_detail_screen.dart
│   │       ├── leave_request_form_sheet.dart
│   │       ├── overtime_request_form_sheet.dart
│   │       └── makeup_request_form_sheet.dart
│   └── notifications/                 🆕 Phase 5-B
│       └── presentation/
│           └── notifications_screen.dart
├── shared/
│   └── widgets/
│       ├── main_scaffold.dart         ✅（Phase 5-B 加 Badge）
│       └── status_badge.dart          🆕
└── router/
    └── app_router.dart                ✅（新增路由）
```

---

## 附錄 B：pubspec.yaml 新增依賴

```yaml
dependencies:
  # Phase 5-A：FCM（在現有基礎上取消注解或新增）
  firebase_core: ^3.6.0
  firebase_messaging: ^15.1.3

  # Phase 4-A：日期計算輔助（若需要）
  intl: ^0.19.0 # 若 flutter_localizations 不夠用
```

---

_本文件由 Claude Code 生成，版本 v1.0（2026-03-18）_
_後端 API 版本參照：attendance-api dev branch（commit f0356ec）_
