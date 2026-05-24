# Phase 7：個人功能完善 & 月報表強化

> **所屬專案：** 中小企業差勤管理系統
> **階段目標：** 補齊 APP 個人頁籤快捷功能（變更密碼、LINE 解除、關於系統）、強化個人月報表內容與入口位置、補充 API 端點支援；Admin 個人帳戶功能待 Phase 2 登入完成後實作。
> **前置條件：** Phase 2–6-B 完成（現有 APP 功能就緒）
> **最後更新：** 2026-04-19

---

## 目錄

1. [功能範圍與差異分析](#1-功能範圍與差異分析)
2. [後端 API（7-API）](#2-後端-api)
3. [APP 改動（7-APP）](#3-app-改動)
4. [Admin 後台（7-Admin）](#4-admin-後台)
5. [完成檢核](#5-完成檢核)

---

## 1. 功能範圍與差異分析

### 1.1 APP 個人頁籤快捷功能（現況 vs 目標）

| 功能          | 現況                        | 目標                                             |
| ------------- | --------------------------- | ------------------------------------------------ |
| 變更密碼      | ❌ 未實作                   | BottomSheet / Dialog：舊密碼 + 新密碼 + 確認密碼 |
| LINE 帳號解除 | ❌ 未實作（只顯示綁定狀態） | 在「LINE 已綁定」Card 加入「解除綁定」按鈕       |
| 關於系統      | ❌ 未實作                   | Dialog：App 版本、API 版本、著作權資訊           |

### 1.2 APP 月報表（現況 vs 目標）

| 項目     | 現況                         | 目標                                                             |
| -------- | ---------------------------- | ---------------------------------------------------------------- |
| 入口位置 | 個人頁快捷清單               | **出勤紀錄頁 AppBar 右上角「月報表」按鈕**（同時保留個人頁入口） |
| 統計磚塊 | 出勤天數、異常天數、外勤天數 | 新增：遲到次數、早退次數、請假天數（時數）、加班時數             |
| 每日明細 | 日期 + 狀態 + 上下班時間     | 新增：打卡方式 icon（gps/wifi/remote）、工時                     |

### 1.3 Admin 個人帳戶功能

目前 Admin 以 `x-employee-id` Header 模擬身份，**尚未實作登入**（Phase 2 待開始）。

個人帳戶功能（變更密碼、關於頁）需等 Phase 2 完成後一併實作，本文件僅規劃 API 端點，Admin UI 列為 **Phase 2+ 後續任務**。

---

## 2. 後端 API

### 2.1 子任務總表

| 子任務  | 內容                                | 狀態    |
| ------- | ----------------------------------- | ------- |
| 7-API-A | 帳戶管理 API（變更密碼、LINE 解除） | ✅ 完成 |
| 7-API-B | 個人月報表數據強化                  | ✅ 完成 |

---

### 7-API-A：帳戶管理 API

#### PATCH `/api/v1/auth/password` — 變更密碼

**角色限制：** 所有已登入員工（JWT）

**Request Body：**

```json
{
  "currentPassword": "OldPass@123",
  "newPassword": "NewPass@456"
}
```

**業務規則：**

- 驗證 `currentPassword` 與 DB 中 `password_hash` 相符（bcrypt.compare）
- `newPassword` 最少 8 字元，需含英文與數字（class-validator `@Matches`）
- 更新成功後 revoke 現有 refresh tokens（防止舊 token 繼續使用）

**回應：**

```json
// 200 OK
{ "success": true }

// 400 — 舊密碼錯誤
{ "success": false, "error": "目前密碼不正確" }

// 400 — 新密碼格式不符
{ "success": false, "error": "新密碼需至少 8 個字元，且包含英文與數字" }
```

---

#### DELETE `/api/v1/auth/line` — 解除 LINE 帳號綁定

**角色限制：** 所有已登入員工（JWT）

**Request Body：** 無

**業務規則：**

- 將 `employees.line_user_id` 設為 `NULL`
- 同步刪除 `line_tokens` 資料表中對應的 token 記錄（若有此資料表）

**回應：**

```json
// 200 OK
{ "success": true }

// 400 — 尚未綁定
{ "success": false, "error": "此帳號尚未綁定 LINE" }
```

---

#### DTO 定義

```typescript
// src/auth/dto/change-password.dto.ts
import { IsString, MinLength, Matches } from "class-validator";

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[a-zA-Z])(?=.*\d).+$/, {
    message: "新密碼需至少 8 個字元，且包含英文與數字",
  })
  newPassword: string;
}
```

---

### 7-API-B：個人月報表數據強化

擴充 `GET /api/v1/attendance/monthly` 的回應格式，加入每日打卡方式與月度統計摘要。

**Query 參數：** 不變（`year`、`month`）

**現有回應（缺少欄位）：**

```json
{
  "year": 2026,
  "month": 4,
  "records": [
    {
      "date": "2026-04-01",
      "clockIn": "...",
      "clockOut": "...",
      "status": "normal",
      "isRemote": false
    }
  ]
}
```

**目標回應（新增欄位標 🆕）：**

```json
{
  "year": 2026,
  "month": 4,
  "summary": {
    "attendanceDays": 18,
    "lateTimes": 2,
    "earlyLeaveTimes": 1,
    "leaveHours": 8.0,
    "overtimeHours": 3.5
  },
  "records": [
    {
      "date": "2026-04-01",
      "clockIn": "2026-04-01T09:05:00Z",
      "clockOut": "2026-04-01T18:10:00Z",
      "clockInMethod": "gps",
      "clockOutMethod": "gps",
      "status": "late",
      "isRemote": false,
      "workHours": 9.08
    }
  ]
}
```

**新增欄位說明：**

| 欄位                      | 來源               | 說明                                                 |
| ------------------------- | ------------------ | ---------------------------------------------------- |
| `summary.attendanceDays`  | attendance_records | status IN ('normal','late','early_leave') 的天數     |
| `summary.lateTimes`       | attendance_records | status = 'late' 的次數                               |
| `summary.earlyLeaveTimes` | attendance_records | status = 'early_leave' 的次數                        |
| `summary.leaveHours`      | leave_requests     | status = 'approved' 且在該月範圍內的請假時數合計     |
| `summary.overtimeHours`   | overtime_requests  | status = 'approved' 且在該月範圍內的核准加班時數合計 |
| `record.clockInMethod`    | attendance_records | clock_in_method 欄位（gps/wifi/remote）              |
| `record.clockOutMethod`   | attendance_records | clock_out_method 欄位                                |
| `record.workHours`        | 計算               | (clockOut - clockIn).inMinutes / 60，null 若任一缺失 |

**後端實作位置：** `api/src/attendance/attendance.service.ts` 的 `getMonthlyAttendance()` 方法

---

## 3. APP 改動

### 3.1 子任務總表

| 子任務  | 內容                          | 相依         |
| ------- | ----------------------------- | ------------ |
| 7-APP-A | 月報表入口 & 模型更新         | 7-API-B      |
| 7-APP-B | 月報表統計磚塊 & 每日明細強化 | 7-APP-A      |
| 7-APP-C | 個人頁：變更密碼              | 7-API-A      |
| 7-APP-D | 個人頁：LINE 帳號解除         | 7-API-A      |
| 7-APP-E | 個人頁：關於系統              | 無（純前端） |

---

### 7-APP-A：月報表入口 & 模型更新

#### 1. 出勤紀錄頁 AppBar 加入「月報表」按鈕

**檔案：** `app/lib/features/attendance/presentation/attendance_calendar_screen.dart`

在 `AppBar` 加入 `actions`：

```dart
appBar: AppBar(
  title: const Text('出勤紀錄'),
  actions: [
    IconButton(
      icon: const Icon(Icons.bar_chart_outlined),
      tooltip: '月報表',
      onPressed: () => context.push(
        '/calendar/report',
        extra: (_focusedDay.year, _focusedDay.month),  // 傳遞當前月份
      ),
    ),
  ],
),
```

> **注意：** GoRouter 的 `/calendar/report` 路由需改為接受 `extra`（可選的 (year, month) tuple），月報表初始月份改從 `extra` 讀取，若 null 則用 DateTime.now()。

#### 2. 更新 AttendanceRecord 模型

**檔案：** `app/lib/core/models/attendance_record.dart`

新增欄位：

```dart
class AttendanceRecord {
  final String date;
  final DateTime? clockIn;
  final DateTime? clockOut;
  final String? clockInMethod;   // 🆕
  final String? clockOutMethod;  // 🆕
  final String? status;
  final bool isRemote;
  final double? workHours;       // 🆕

  // fromJson 同步更新
}
```

#### 3. 新增 MonthlyAttendanceSummary 模型

**檔案：** `app/lib/core/models/monthly_attendance.dart`

```dart
class MonthlyAttendanceSummary {
  final int attendanceDays;
  final int lateTimes;
  final int earlyLeaveTimes;
  final double leaveHours;
  final double overtimeHours;

  const MonthlyAttendanceSummary({...});

  factory MonthlyAttendanceSummary.fromJson(Map<String, dynamic> json) => ...
}

class MonthlyAttendance {
  final int year;
  final int month;
  final MonthlyAttendanceSummary? summary;  // 🆕
  final List<AttendanceRecord> records;
  ...
}
```

---

### 7-APP-B：月報表統計磚塊 & 每日明細強化

**檔案：** `app/lib/features/attendance/presentation/monthly_report_screen.dart`

#### 統計磚塊重構

將現有 3 個磚塊（出勤天數、異常天數、外勤天數）改為 6 個：

```
Row 1：出勤天數（綠）| 遲到次數（橙）| 早退次數（黃）
Row 2：請假時數（藍） | 加班時數（紫）| 外勤天數（青）
```

優先使用 API 回傳的 `summary` 物件；若 API 未回傳 summary（相容舊版），則 fallback 為從 records 計算。

#### 每日明細欄位補充

`_DayRow` widget 新增：

```dart
// 打卡方式 icon
Icon _methodIcon(String? method) => switch (method) {
  'gps'    => const Icon(Icons.location_on, size: 14, color: Colors.blue),
  'wifi'   => const Icon(Icons.wifi, size: 14, color: Colors.green),
  'remote' => const Icon(Icons.travel_explore, size: 14, color: Colors.orange),
  _        => const SizedBox.shrink(),
};

// 工時顯示（若有）
if (record.workHours != null)
  Text('${record.workHours!.toStringAsFixed(1)}h',
       style: TextStyle(fontSize: 11, color: Colors.grey.shade600))
```

---

### 7-APP-C：個人頁 — 變更密碼

**檔案：** `app/lib/features/profile/presentation/profile_screen.dart`

在快捷功能 Card 的最後加入 ListTile：

```dart
ListTile(
  leading: const Icon(Icons.lock_outline),
  title: const Text('變更密碼'),
  trailing: const Icon(Icons.chevron_right),
  onTap: () => _showChangePasswordDialog(context, ref),
),
```

**Dialog 結構：**

```dart
showDialog(
  builder: (_) => AlertDialog(
    title: const Text('變更密碼'),
    content: Column(children: [
      TextFormField(label: '目前密碼', obscureText: true),
      TextFormField(label: '新密碼（8碼以上，含英文與數字）', obscureText: true),
      TextFormField(label: '確認新密碼', obscureText: true),
    ]),
    actions: [取消, 確認],
  ),
);
```

**API 呼叫：**

```dart
await dio.patch('/auth/password', data: {
  'currentPassword': currentPw,
  'newPassword': newPw,
});
```

---

### 7-APP-D：個人頁 — LINE 帳號解除

**檔案：** `app/lib/features/profile/presentation/profile_screen.dart`

將「LINE 已綁定」Card 的 `trailing` 從 `Icon(Icons.check_circle)` 改為加入解除按鈕：

```dart
trailing: TextButton(
  style: TextButton.styleFrom(foregroundColor: Colors.red),
  onPressed: () => _confirmUnbindLine(context, ref),
  child: const Text('解除綁定'),
),
```

確認 Dialog → 呼叫：

```dart
await dio.delete('/auth/line');
// 成功後更新 authProvider（清除 employee.lineUserId）
```

---

### 7-APP-E：個人頁 — 關於系統

**檔案：** `app/lib/features/profile/presentation/profile_screen.dart`

在登出按鈕 Card 之前，加入獨立 Card：

```dart
Card(
  child: ListTile(
    leading: const Icon(Icons.info_outline),
    title: const Text('關於系統'),
    trailing: const Icon(Icons.chevron_right),
    onTap: () => showAboutDialog(
      context: context,
      applicationName: '差勤管理系統',
      applicationVersion: '1.0.0',   // 從 pubspec.yaml 動態讀取：Package.appVersion
      applicationLegalese: '© 2026 Your Company. All rights reserved.',
      children: [
        const Text('後端 API：v1'),
        const SizedBox(height: 8),
        const Text('技術支援：support@yourcompany.com'),
      ],
    ),
  ),
),
```

> 版本號建議使用 `package_info_plus` 套件動態讀取（`PackageInfo.fromPlatform()`），可不引入依賴改用常數。

---

### 3.2 APP 路由更新

**檔案：** `app/lib/router/app_router.dart`

`/calendar/report` 路由改為：

```dart
GoRoute(
  path: '/calendar/report',
  builder: (context, state) {
    final extra = state.extra as (int, int)?;
    return MonthlyReportScreen(
      initialYear:  extra?.$1,
      initialMonth: extra?.$2,
    );
  },
),
```

`MonthlyReportScreen` 建構子新增可選參數：

```dart
class MonthlyReportScreen extends ConsumerStatefulWidget {
  final int? initialYear;
  final int? initialMonth;
  const MonthlyReportScreen({this.initialYear, this.initialMonth, super.key});

  // initState 中：
  // _month = DateTime(initialYear ?? DateTime.now().year,
  //                   initialMonth ?? DateTime.now().month);
}
```

---

## 4. Admin 後台

### 4.1 個人帳戶功能（Phase 2+ 後實作）

Admin 目前尚未有登入機制，以下為 **規劃項目**，等 Phase 2 完成後執行：

| 功能                       | 說明                                                        |
| -------------------------- | ----------------------------------------------------------- |
| 個人帳戶頁 (`/my/profile`) | 顯示姓名、員工編號、角色、LINE 綁定狀態                     |
| 變更密碼 (`/my/password`)  | 表單：目前密碼 + 新密碼 + 確認；呼叫 `PATCH /auth/password` |
| LINE 解除綁定              | 在個人帳戶頁加入按鈕；呼叫 `DELETE /auth/line`              |
| 關於頁                     | Modal 或頁面：系統版本、聯絡資訊                            |

> **注意：** Admin 沒有「LINE 登入」功能，LINE 解除功能低優先度，可根據實際需求決定是否實作。

### 4.2 Admin 側邊欄規劃（Phase 2+ 後更新）

Phase 2 完成後在 MainLayout Header 加入使用者選單（Dropdown）：

- 個人資料
- 變更密碼
- 登出

---

## 5. 完成檢核

### 7-API-A 帳戶管理 API

- [ ] `PATCH /auth/password`（正確舊密碼）→ 200 OK
- [ ] `PATCH /auth/password`（錯誤舊密碼）→ 400 + 正確錯誤訊息
- [ ] `PATCH /auth/password`（新密碼格式錯誤）→ 400 + 格式錯誤訊息
- [ ] `DELETE /auth/line`（已綁定帳號）→ 200 OK，DB 中 line_user_id = NULL
- [ ] `DELETE /auth/line`（未綁定帳號）→ 400 + 正確錯誤訊息
- [ ] `GET /auth/me` 解除後確認 lineUserId 為 null

### 7-API-B 月報表數據強化

- [ ] `GET /attendance/monthly` 回應包含 `summary` 物件
- [ ] `summary.lateTimes` 與 records 中 status='late' 的數量一致
- [ ] `summary.leaveHours` 正確累計當月已核准請假時數
- [ ] `summary.overtimeHours` 正確累計當月已核准加班時數
- [ ] records 中每筆含 `clockInMethod`、`clockOutMethod`、`workHours`
- [ ] `workHours` 計算正確（時差分鐘 / 60，四捨五入至小數點後 2 位）

### 7-APP-A 月報表入口 & 模型

- [ ] 出勤紀錄頁 AppBar 右上角顯示月報表按鈕（bar_chart icon）
- [ ] 點擊後進入月報表，且月份與當前月曆一致
- [ ] `AttendanceRecord.fromJson` 正確解析 clockInMethod / clockOutMethod / workHours

### 7-APP-B 月報表內容強化

- [ ] 統計區塊顯示 6 個磚塊（出勤/遲到/早退/請假/加班/外勤）
- [ ] 每日明細顯示打卡方式 icon
- [ ] 每日明細顯示工時（格式：`8.5h`）
- [ ] API 未含 summary 時，fallback 計算遲到/早退次數不報錯

### 7-APP-C 變更密碼

- [ ] 點擊「變更密碼」→ Dialog 出現，含三個輸入欄位
- [ ] 新密碼 ≠ 確認密碼 → 前端即時提示，不送出 API
- [ ] 舊密碼錯誤 → 顯示 API 錯誤訊息
- [ ] 成功後 Dialog 關閉，顯示 SnackBar 成功提示

### 7-APP-D LINE 帳號解除

- [ ] 已綁定狀態顯示「解除綁定」按鈕
- [ ] 點擊後出現確認 Dialog
- [ ] 確認後呼叫 API → 成功後畫面回到「LINE 尚未綁定」狀態
- [ ] 解除後可重新執行「立即綁定」流程

### 7-APP-E 關於系統

- [ ] 個人頁顯示「關於系統」入口
- [ ] 點擊後顯示 Dialog（含版本號、著作權）
