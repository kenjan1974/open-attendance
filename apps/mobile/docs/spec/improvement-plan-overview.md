# App 改善計劃總覽

> 版本：2026-04-25　依據架構審查報告產生
> 最後更新：2026-04-27（#5 CheckinScreen 拆分完成）

## 健康度現況

整體評分 **5.5 / 10**。主要路由、Riverpod provider、API service 分層已有基本輪廓，但以下幾個面向需要在正式上線前處理完畢。

---

## 優先順序總表

圖例：✅ 已完成　⏳ 待處理

| #   | 狀態 | 嚴重程度 | 面向       | 問題摘要                                                                                                             | 詳細規格                                                                         |
| --- | ---- | -------- | ---------- | -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | ⏳   | Critical | 安全性     | 明文傳輸：Android `usesCleartextTraffic=true`、iOS `NSAllowsArbitraryLoads=true`、預設 API URL 用 `http://`          | [security-hardening.md](./security-hardening.md#1-明文傳輸)                      |
| 2   | ✅   | High     | 安全性     | Auth refresh 無 mutex，並發 401 只有第一個 request 成功 refresh                                                      | [security-hardening.md](./security-hardening.md#2-auth-refresh-concurrency)      |
| 3   | ✅   | High     | 安全性     | FCM device token 登出未 deregister，換帳號通知外洩                                                                   | [security-hardening.md](./security-hardening.md#3-fcm-device-token-lifecycle)    |
| 4   | ✅   | High     | 程式碼品質 | 請假/加班/補卡表單 server date 未取得時 fallback `DateTime.now()`，違反 CLAUDE.md 規則                               | [architecture-refactor.md](./architecture-refactor.md#1-server-date-provider)    |
| 5   | ✅   | High     | 架構設計   | `CheckinScreen` 已拆分為打卡流程 controller、位置判定 service 與多個 presentation widgets                            | [architecture-refactor.md](./architecture-refactor.md#2-checkin-screen-拆分)     |
| 6   | ✅   | High     | 可維護性   | `widget_test.dart` import `shimmer/main.dart`，完全不測試本 App                                                      | [architecture-refactor.md](./architecture-refactor.md#3-測試覆蓋補強)            |
| 7   | ✅   | Medium   | 安全性     | `[測試] GPS 詳細資訊` 已移至 `DebugGpsInfo`，並以 `kDebugMode` 限制只在 debug build 顯示                             | [security-hardening.md](./security-hardening.md#4-測試資訊外洩)                  |
| 8   | ✅   | Medium   | 安全性     | `Image.network(photoUrl)` 未附授權標頭、未限制 domain                                                                | [security-hardening.md](./security-hardening.md#5-外勤照片載入)                  |
| 9   | ✅   | Medium   | 架構設計   | `ProfileScreen` 直接呼叫 Dio 做 API，UI 與 endpoint 耦合                                                             | [architecture-refactor.md](./architecture-refactor.md#4-profile-screen-api-耦合) |
| 10  | ✅   | Medium   | 架構設計   | GoRouter `state.extra as String` 強轉，deep link 缺 extra 時 crash                                                   | [architecture-refactor.md](./architecture-refactor.md#5-router-extra-安全轉型)   |
| 11  | ✅   | Medium   | 可維護性   | 錯誤處理 `toString().contains(...)` 判斷業務錯誤，後端文案一改就誤判                                                 | [architecture-refactor.md](./architecture-refactor.md#6-錯誤處理統一)            |
| 12  | ✅   | Medium   | 程式碼品質 | `_extractListData` 重複於 requests_api / approvals_api；靜默回空陣列                                                 | [architecture-refactor.md](./architecture-refactor.md#7-api-parser-統一)         |
| 13  | ✅   | Medium   | 程式碼品質 | `RequestDetailScreen` 與 `ApprovalDetailScreen` 重複大量狀態/欄位顯示邏輯                                            | [architecture-refactor.md](./architecture-refactor.md#8-detail-screen-重複邏輯)  |
| 14  | ✅   | Medium   | 效能       | 申請單改用年度範圍查詢（`startDate/endDate` + `limit=1000`），AppBar 加 `< YYYY >` 切換；平衡卡同步年度；不需分頁 UI | [architecture-refactor.md](./architecture-refactor.md#9-清單分頁)                |
| 15  | ✅   | Medium   | 可維護性   | FCM / 公司設定錯誤只 `debugPrint`，release 問題難追蹤                                                                | [architecture-refactor.md](./architecture-refactor.md#10-structured-logging)     |
| 16  | ✅   | Medium   | 依賴套件   | 已升級相容依賴；`network_info_plus` 8.x 與 `flutter_secure_storage_windows` 的 `win32` constraint 衝突，暫留 7.0     | [architecture-refactor.md](./architecture-refactor.md#11-依賴升級)               |
| 17  | ✅   | Low      | 程式碼品質 | `main.dart` 保留 Flutter template `MyHomePage`                                                                       | [architecture-refactor.md](./architecture-refactor.md#12-template-清理)          |
| 18  | ✅   | Low      | 效能       | 通知「全部已讀」逐筆 `await API`，建議後端提供 batch endpoint                                                        | [architecture-refactor.md](./architecture-refactor.md#13-通知批次已讀)           |
| 19  | ✅   | Low      | 效能       | `monthlyAttendanceProvider` FutureProvider.family 無 `autoDispose`，多月份 cache 累積                                | [architecture-refactor.md](./architecture-refactor.md#14-provider-autodispose)   |
| 20  | ✅   | Low      | 依賴套件   | `pubspec.yaml` 多個套件可能未使用（retrofit、flutter_screenutil、geocoding 等）                                      | [architecture-refactor.md](./architecture-refactor.md#15-清理未使用依賴)         |

---

## 建議執行順序

### Sprint 1（上線前必做）—— 2026-04-25 已完成 #2 #3 #4 #6 #11；2026-04-27 已完成 #7

- #1 ⏳ 移除明文傳輸設定，設定 HTTPS only（上線前再做）
- #2 ✅ Auth refresh Completer queue — `auth_interceptor.dart`
- #3 ✅ FCM token deregister on logout + reset on login — `fcm_service.dart`、`auth_notifier.dart`；API 新增 `DELETE /auth/device`
- #4 ✅ `serverDateProvider` + 三個申請表單強制等待 server date — `server_date_provider.dart`
- #6 ✅ `widget_test.dart` 修正 shimmer import
- #7 ✅ `[測試] GPS` widget 已移至 `DebugGpsInfo`，並加上 `kDebugMode` guard
- #11 ✅ API error code 欄位 + `extractApiErrorMessage` + `checkin_screen` 改用 code 判斷

### Sprint 2（品質補強）—— 2026-04-25 已完成 #8 #9 #10；2026-04-27 已完成 #5

- #5 ✅ CheckinScreen 拆分（LocationEligibilityService + ClockInNotifier + CheckinFlowController + presentation widgets）
- #8 ✅ 外勤照片 domain 白名單（`_isAllowedPhotoUrl`，限 `*.supabase.co`）
- #9 ✅ `changePassword` / `unbindLine` 移至 `AuthNotifier`；ProfileScreen 移除 Dio import
- #10 ✅ Router `/line-bind` 用 `is! String` guard；`/calendar/report` 用 `is (int,int)` guard
- 補充有效單元測試（auth interceptor、location eligibility、server date、error parser）

### Sprint 3（維護性與效能）—— 2026-04-25 已完成 #12 #15 #16 #17 #19 #20

- #12 ✅ `extractListData` 抽取至 `core/network/api_helpers.dart`，兩個 API 檔共用
- #13 ✅ 共用 widget 抽到 `shared/widgets/request_shared_widgets.dart`；兩個 detail screen 移除重複程式碼
- #14 ✅ 申請單改年度範圍查詢（`limit=1000`）+ AppBar `< YYYY >` 切換；假期餘額卡同步年度；無分頁 UI
- #15 ✅ `AppLogger` 替換 `debugPrint`；error 級別預留 Crashlytics 接入點
- #16 ✅ 依賴升級（`flutter_local_notifications` 18→21；`@playwright/test` 1.58→1.59；`network_info_plus` 8.x 因 `flutter_secure_storage_windows` 鎖 `win32 ^5.5.4` 暫留 7.0）
- #17 ✅ 刪除 `main.dart` template `MyHomePage`
- #18 ✅ 後端加 `PUT /notifications/read-all` bulk update；前端改單次呼叫
- #19 ✅ `monthlyAttendanceProvider` 加 `autoDispose`
- #20 ✅ 移除 9 個 dependencies + 4 個 dev_dependencies（共 55 個間接套件一併清除）
