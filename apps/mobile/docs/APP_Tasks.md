# 差勤管理 APP — 開發任務清單

> 此檔保留 Flutter 任務履歷；跨專案現況請先看 `../../docs/current-state.md`。

> **對應規劃書：** `APP_Development_Plan.md`
> **前置條件：** Phase 2（登入）✅、Phase 3（打卡）✅ 已完成
> **最後更新：** 2025-07-17

---

## Phase 4-A：申請單模組（請假 / 加班 / 補卡） ✅

### 資料模型

- [x] 建立 `lib/core/models/leave_type.dart`（LeaveType + fromJson）
- [x] 建立 `lib/core/models/leave_request.dart`（LeaveRequest + fromJson，含 ApprovalStep）
- [x] 建立 `lib/core/models/overtime_request.dart`（OvertimeRequest + fromJson）
- [x] 建立 `lib/core/models/makeup_request.dart`（MakeupRequest + fromJson）

### API Service

- [x] 建立 `lib/features/requests/requests_api.dart`
  - [x] `fetchLeaveTypes()` → GET `/leave-types`
  - [x] `fetchLeaveRequests()` → GET `/leave-requests`
  - [x] `createLeaveRequest(payload)` → POST `/leave-requests`
  - [x] `cancelLeaveRequest(id)` → PUT `/leave-requests/:id/cancel`
  - [x] `fetchOvertimeRequests()` → GET `/overtime-requests`
  - [x] `createOvertimeRequest(payload)` → POST `/overtime-requests`
  - [x] `cancelOvertimeRequest(id)` → PUT `/overtime-requests/:id/cancel`
  - [x] `fetchMakeupRequests()` → GET `/makeup-requests`
  - [x] `createMakeupRequest(payload)` → POST `/makeup-requests`
  - [x] `cancelMakeupRequest(id)` → PUT `/makeup-requests/:id/cancel`

### Riverpod Providers

- [x] `leaveTypesProvider`（FutureProvider）
- [x] `leaveRequestsProvider`（FutureProvider，支援 invalidate 重整）
- [x] `overtimeRequestsProvider`（FutureProvider）
- [x] `makeupRequestsProvider`（FutureProvider）
- [x] `requestsServiceProvider`（Provider<RequestsApiService>）

### UI — 申請單首頁（RequestsScreen）

- [x] 建立 `lib/features/requests/presentation/requests_screen.dart`
- [x] 三個 Tab：請假申請 / 加班申請 / 補卡申請
- [x] 每個 Tab 顯示申請單列表（Card + 狀態顏色徽章）
  - pending → 橙色 / approved → 綠色 / rejected → 紅色 / cancelled → 灰色
- [x] 每個 Tab 右下角「＋」新增按鈕
- [x] 空列表時顯示「目前沒有申請紀錄」佔位文字
- [x] 下拉重整（RefreshIndicator）

### UI — 申請單詳情（RequestDetailScreen）

- [x] 建立 `lib/features/requests/presentation/request_detail_screen.dart`
- [x] 顯示申請單所有欄位（假別/日期/原因/狀態/審核步驟）
- [x] 「撤銷」按鈕（pending 狀態才顯示）
- [x] 撤銷後重整列表

### UI — 請假申請表單（LeaveRequestFormScreen）

- [x] 建立 `lib/features/requests/presentation/leave_request_form_screen.dart`
- [x] 假別下拉選單（從 leaveTypesProvider 取得，isActive=true 才顯示）
- [x] 日期範圍選擇器（DateRangePicker）
- [x] 時間制請假：開始/結束時間 TimePicker（minUnit == 'hour'）
- [x] 請假事由文字輸入
- [ ] 附件上傳按鈕（image_picker，`requires_attachment=true` 才必填）— **待實作**
  > 資料模型（`attachmentUrl`）與 API 參數（`createLeaveRequest(attachmentUrl)`）已備妥；
  > 需整合 `image_picker` 選圖、上傳至 Supabase Storage，再將 URL 帶入請假單。
  > 對應 `docs/current-state.md` 的「部分完成」項目。
- [x] 提交按鈕 + 載入狀態
- [x] 提交成功後返回列表並重整

### UI — 加班申請表單（OvertimeRequestFormScreen）

- [x] 建立 `lib/features/requests/presentation/overtime_request_form_screen.dart`
- [x] 加班類型 SegmentedButton：weekend / holiday / typhoon
- [x] 日期選擇器（DatePicker）
- [x] 自動計算加班時數（起訖時間差）
- [x] 加班原因文字輸入
- [x] 提交按鈕 + 載入狀態

### UI — 補卡申請表單（MakeupRequestFormScreen）

- [x] 建立 `lib/features/requests/presentation/makeup_request_form_screen.dart`
- [x] 補卡日期選擇器（DatePicker，限 3 天內）
- [x] 補卡類型 SegmentedButton：clock_in / clock_out
- [x] 補卡時間選擇器（TimePicker）
- [x] 原因文字輸入
- [x] 提交按鈕 + 載入狀態
- [x] 支援從月曆預帶日期與類型參數

### 路由設定

- [x] 更新 `lib/router/app_router.dart`：新增 `/requests` branch（StatefulShellBranch）
- [x] 新增 `/requests/leave/new` route
- [x] 新增 `/requests/overtime/new` route
- [x] 新增 `/requests/makeup/new` route（支援 query params: date, type）
- [x] 新增 `/requests/:type/:id` 詳情 route

### 底部導覽列

- [x] 更新 `lib/shared/widgets/main_scaffold.dart`
  - 從 3 個 Tab 擴充為 5 個 Tab
  - 加入「申請單」（Icons.assignment）Tab
  - 加入「通知」（Icons.notifications_outlined）Tab（Phase 5 先佔位）

### 共用元件

- [x] `lib/shared/widgets/status_badge.dart` — 狀態顏色徽章
- [x] `lib/shared/widgets/empty_state.dart` — 空列表佔位元件
- [x] `lib/shared/utils/date_formatter.dart` — 日期格式化工具

---

## Phase 4-B：假期餘額查詢 ✅

### 資料模型

- [x] 建立 `lib/core/models/leave_balance.dart`（LeaveBalance + fromJson）

### API Service

- [x] 在 `requests_api.dart` 新增 `leaveBalancesProvider` → GET `/leave-balances/me?year=YYYY`

### Riverpod Providers

- [x] `leaveBalancesProvider`（FutureProvider.family<List<LeaveBalance>, int>，以 year 為 key）

### UI — 假期餘額卡片

- [x] 建立 `lib/features/requests/presentation/leave_balance_card.dart`
- [x] 顯示各假別剩餘天數進度條（LinearProgressIndicator）
- [x] 年份切換器（顯示上一年/本年）
- [x] 在 RequestsScreen 的請假 Tab 頂部嵌入餘額摘要卡片

---

## Phase 5-A：FCM 推播通知整合 ✅

### FlutterFire 設定

- [x] 在 Firebase Console 建立 Android 應用（取得 google-services.json）
- [x] 手動建立 `lib/firebase_options.dart`（從 google-services.json 提取 Android 設定值）
- [x] 將 `google-services.json` 複製到 `android/app/`
- [x] 更新 `android/settings.gradle.kts`：加入 `com.google.gms.google-services v4.4.2`
- [x] 更新 `android/app/build.gradle.kts`：加入 `id("com.google.gms.google-services")`

### pubspec.yaml 依賴

- [x] `firebase_core: ^4.5.0` 已在 pubspec.yaml
- [x] `firebase_messaging: ^16.1.2` 已在 pubspec.yaml
- [x] `flutter_local_notifications: ^18.0.0` 已新增
- [x] 執行 `flutter pub get`

### FcmService 實作

- [x] 建立 `lib/core/services/fcm_service.dart`
  - [x] `init()` — 請求通知權限（Android 13+）
  - [x] `getToken()` — 取得 FCM token
  - [x] `registerToken(fcmToken)` — POST `/auth/device` 送 token 給後端
  - [x] `_handleForegroundMessage()` — 前景通知本地顯示（flutter_local_notifications）
  - [x] `_firebaseMessagingBackgroundHandler()` — 背景通知 handler

### main.dart 整合

- [x] `Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform)` 已啟用
- [x] 在 `auth_notifier.dart` 登入成功（password + LINE）後呼叫 `FcmService.init()`
- [x] 設定 `FirebaseMessaging.onBackgroundMessage` handler

### AndroidManifest.xml

- [x] 加入 `POST_NOTIFICATIONS` 權限（Android 13+）

---

## Phase 5-B：通知中心頁面 ✅

### 資料模型

- [x] 建立 `lib/core/models/notification_item.dart`（NotificationItem + fromJson + displayTitle + targetRoute）

### API Service

- [x] 建立 `lib/features/notifications/notifications_api.dart`
  - [x] `notificationsProvider` → GET `/notifications?limit=50`
  - [x] `unreadCountProvider` → GET `/notifications/unread-count`
  - [x] `markAsRead(id)` → PUT `/notifications/:id/read`

### Riverpod Providers

- [x] `notificationsProvider`（FutureProvider<List<NotificationItem>>）
- [x] `unreadCountProvider`（FutureProvider<int>）
- [x] `notificationsServiceProvider`（Provider）

### UI — 通知中心（NotificationsScreen）

- [x] 更新 `lib/features/notifications/presentation/notifications_screen.dart`
- [x] 通知列表（已讀 vs 未讀樣式區分，未讀藍點）
- [x] 點擊通知標記已讀並導航至對應申請單
- [x] 「全部標記已讀」按鈕（逐筆呼叫 API）
- [x] 空列表佔位文字

### 底部導覽 Badge

- [x] 更新 `main_scaffold.dart`：在通知 Tab icon 上顯示未讀數量 Badge

---

## Phase 5-C：個人資料頁完善 ✅

### UI 擴充

- [x] 更新 `lib/features/profile/presentation/profile_screen.dart`
  - [x] 角色標籤 `_RoleChip`（管理員 / 老闆 / 一般員工）
  - [x] LINE 綁定狀態顯示（已綁定 / 未綁定）
  - [x] LINE 綁定按鈕（若未綁定，點擊啟動 LINE 登入流程）
  - [x] 「我的申請紀錄」快捷入口 → `/requests`
  - [x] 「月出勤報表」快捷入口 → `/calendar/report`

---

## Phase 6-A：出勤異常列表與快速補卡 ✅

### UI — 月曆頁擴充（AttendanceCalendarScreen）

- [x] 月曆格子顯示異常圖示（警告 ⚠️ 小圖示疊加在日期點上）
- [x] `_isAnomaly()` 輔助方法（late/early_leave/absent/insufficient_hours/missing_clock_out）
- [x] 選取有異常的日期後顯示「申請補卡」快捷按鈕（`OutlinedButton.icon`）
- [x] 點擊快捷按鈕自動帶入日期與類型（clock_in/clock_out）並跳轉補卡申請表單

---

## Phase 6-B：月報表摘要 ✅

### UI — 月報表頁（MonthlyReportScreen）

- [x] 建立 `lib/features/attendance/presentation/monthly_report_screen.dart`
- [x] 月份切換器（上一月 / 下一月，不可超過當月）
- [x] 統計磚塊：出勤天數 / 異常天數 / 外勤天數
- [x] 異常分類明細（遲到 / 早退 / 缺席 / 未打下班卡 / 時數不足）
- [x] 每日出勤記錄列表（日期 + 狀態徽章 + 打卡時間範圍）

### 路由設定

- [x] 在 `app_router.dart` 的 `/calendar` 下新增子路由 `report` → `MonthlyReportScreen`

---

## 共用元件（可在 Phase 4 開始時建立）

- [x] `lib/shared/widgets/status_badge.dart` — 狀態顏色徽章（pending/approved/rejected/cancelled）
- [x] `lib/shared/widgets/empty_state.dart` — 空列表佔位元件
- [x] `lib/shared/widgets/error_retry.dart` — 錯誤重試元件
- [x] `lib/shared/widgets/loading_overlay.dart` — 全頁載入遮罩
- [x] `lib/shared/utils/date_formatter.dart` — 日期格式化工具（yyyy-MM-dd、M月d日等）

---

## 完成後驗收清單

### Phase 4-A

- [ ] 可提交請假申請，後台 Admin 頁面看得到
- [ ] 可提交加班申請（假日/颱風日）
- [ ] 可提交補卡申請（3 天內）
- [ ] 申請單狀態正確顯示（pending/approved/rejected/cancelled）
- [ ] 可撤銷 pending 狀態的申請單

### Phase 4-B

- [ ] 可查詢本年度各假別剩餘天數
- [ ] 餘額不足時提交請假回傳明確錯誤訊息

### Phase 5-A + 5-B

- [ ] 後台 Admin 核准/駁回後，APP 收到推播通知
- [ ] 推播通知點擊後跳轉對應申請單詳情頁
- [ ] 通知中心正確顯示未讀數量 badge

### Phase 5-C

- [ ] 個人頁顯示正確員工資訊
- [ ] LINE 未綁定時可從個人頁啟動綁定流程

### Phase 6-A + 6-B

- [ ] 月曆異常日期有視覺標示
- [ ] 可從月曆快速發起補卡申請
- [ ] 月報表數字與後台數字一致

---

## Phase 7：APP 端主管簽核功能 ✅

提供主管透過手機 APP 進行簽核（核准／駁回），支援多階段審核與代理人簽核。
API 端點已存在（`/approvals/pending`、`/approvals/history`、`/{leave|overtime|makeup}-requests/:id/approve|reject`），本階段僅實作 APP UI。

### 資料模型

- [x] 建立 `lib/core/models/pending_approval.dart`（PendingApproval + fromJson + requestTypeLabel）

### API 服務與 Providers

- [x] 建立 `lib/features/approvals/approvals_api.dart`
- [x] `pendingApprovalsProvider`：`GET /approvals/pending`
- [x] `approvalHistoryProvider`：`GET /approvals/history`
- [x] `pendingApprovalCountProvider`：待簽核數量（供 profile badge）
- [x] `ApprovalsApiService.fetchRequestDetail(type, id)`：取得單筆申請詳情
- [x] `ApprovalsApiService.approve(type, id, note?)`
- [x] `ApprovalsApiService.reject(type, id, note?)`

### 簽核中心列表頁

- [x] 建立 `lib/features/approvals/presentation/approval_center_screen.dart`
- [x] 雙 Tab：待簽核（含計數）/ 已簽核
- [x] 下拉更新（RefreshIndicator）
- [x] 項目卡片：類型徽章、第 N 步、申請人、摘要、時間
- [x] 點擊卡片 → `/approvals/:type/:id`

### 簽核詳情頁

- [x] 建立 `lib/features/approvals/presentation/approval_detail_screen.dart`
- [x] FutureBuilder 載入單筆詳情（跨三種單）
- [x] 請假／加班／補卡各自的欄位渲染
- [x] 簽核進度區塊（step1 / step2）
- [x] 底部「核准 / 駁回」按鈕列，pending 才可按
- [x] 備註對話框（選填），含核准／駁回確認
- [x] 成功後 invalidate pendingApprovalsProvider / approvalHistoryProvider

### 路由設定

- [x] 在 `app_router.dart` 加入 `/approvals` → `ApprovalCenterScreen`
- [x] 子路由 `:type/:id` → `ApprovalDetailScreen`
- [x] 放在 ShellRoute 外（不佔底部導覽 tab）

### 個人頁入口

- [x] 在 `profile_screen.dart` 新增「簽核中心」ListTile
- [x] 顯示待簽核紅色 badge（數字 > 0 時）
- [x] 點擊 → `context.push('/approvals')`

### 完成後驗收清單

- [ ] 主管登入 APP 後可在個人頁看到「簽核中心」入口與待簽核數量
- [ ] 待簽核清單正確顯示跨三種單（請假／加班／補卡）
- [ ] 可核准／駁回請假單，並顯示於「已簽核」分頁
- [ ] 多階段審核：第 1 步核准後，第 2 步簽核人能在待簽核清單看到
- [ ] 代理人簽核：原簽核人今日請假，被指定的代理人能在待簽核清單看到並簽核
- [ ] 已結案申請單開啟時不顯示「核准／駁回」按鈕
- [ ] 核准／駁回時可選填備註，Admin 後台看得到

## 尚未完成任務規劃

### 1. 請假附件上傳

- 加入圖片選擇元件與附件預覽。
- 串接檔案上傳流程，把圖片先上傳到後端可存取的位置，再回填 `attachmentUrl`。
- 當假別要求附件時，前端要強制檢查並阻擋送出。

### 2. 通知與個人頁驗證

- 以實機驗證通知點擊後是否能正確跳轉申請詳情。
- 補齊個人頁資料顯示的驗收步驟，確保 LINE 未綁定時可直接進入綁定流程。

### 3. 異常與月報一致性

- 驗證月曆異常標示與後台異常列表的一致性。
- 驗證快速補卡流程的預帶參數與後端申請資料是否一致。
- 將月報表與後台報表的數字差異整理成回歸測試案例。

---

## Phase 3.7：外勤打卡照片上傳與顯示 ✅

外勤打卡拍攝的照片透過後端 API 上傳至 Supabase Storage，並在月曆出勤頁面顯示照片縮圖與全螢幕預覽。

### 已完成項目

- [x] `AttendanceRecord`、`TodayAttendance` Model 新增 `photoUrl` 欄位
- [x] `AttendanceApiService.uploadPhoto(filePath)` — 上傳照片至後端
- [x] `CheckinScreen._performRemoteClock()` — 外勤打卡時自動上傳照片並帶入 `photoUrl`
- [x] `AttendanceCalendarScreen` — 外勤紀錄顯示照片縮圖，點擊可全螢幕預覽（InteractiveViewer）
