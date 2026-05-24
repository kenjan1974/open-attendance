# 差勤管理系統現況

本文件整理目前已確認的實作現況、仍需注意的缺口，以及上線前建議檢查項目。

## 跨專案功能矩陣

| 能力                       | API                            | Admin                                | App                    | 現況                                                                  |
| -------------------------- | ------------------------------ | ------------------------------------ | ---------------------- | --------------------------------------------------------------------- |
| 帳密登入 / refresh         | 已完成                         | 已完成                               | 已完成                 | 三端流程已落地。                                                      |
| LINE Login / 綁定          | 已完成                         | Web 登入已完成；產生綁定碼與解除綁定 | 已完成                 | 三端流程已落地；API 改 loginCode 流程，token 不洩漏到 URL。           |
| 打卡（GPS / Wi-Fi / 外勤） | 已完成                         | 查詢與檢視                           | 已完成                 | Wi-Fi 規則、外勤照片、隔夜打卡已在程式中。                            |
| 異常偵測與處理             | 已完成                         | 已完成                               | 月曆顯示異常與快速補卡 | 基礎處理已完成。                                                      |
| 請假 / 加班 / 補卡申請     | 已完成                         | 已完成                               | 已完成                 | 三種單據都有列表、表單、撤銷與簽核。                                  |
| 簽核中心已簽核歷史         | 已完成                         | 已完成                               | 已完成                 | 已簽核紀錄採 server-side pagination，支援年度、表單種類與申請人篩選。 |
| 假期餘額                   | 已完成                         | 已完成                               | 已完成                 | Admin 與 App 都可查詢。                                               |
| 報表中心                   | 已完成                         | 已完成                               | 個人月報表已完成       | Admin 已有每日、月、薪資、年度、自訂區間。                            |
| 通知中心                   | 已完成                         | 無獨立頁面                           | 已完成                 | App 有通知頁；後端有通知紀錄與多管道發送。                            |
| 個人帳戶功能               | API 已提供變更密碼 / 解除 LINE | 僅 header 身份顯示與登出             | 已完成                 | Admin 尚無獨立個人設定頁。                                            |

## 上線前注意事項

- App、Admin、API 已整併到 open-attendance monorepo，外部使用者應以根目錄 [README.md](../README.md) 與本文件作為主要入口。
- 目前 API 仍保留「12:00 後視為下午半天班、13:30 後算遲到、17:30 應下班」規則；出勤規則以 [specs/attendance-rules.md](specs/attendance-rules.md) 為準。
- 子專案 README 已改為實際模組、啟動方式與文件入口，不再保留開發歷程或任務追蹤文件。

## 目前仍應視為未完成或部分完成的項目

下表依嚴重程度分為三類：**部分完成**（主流程可用，有特定 UI/邏輯缺口）、**延後**（已規劃但刻意延後實作）、**待開始**（正式上線前仍需檢查）。

### 部分完成

| 項目                    | 現況                                                                                                                                                                                                                                                           | 依據                                                                                                                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ~~App 請假附件上傳 UI~~ | ✅ 已完成 — 新增 `leave-upload.controller.ts` API 端點、Flutter 表單整合 image_picker 選圖/上傳/預覽、`requiresAttachment` 必填驗證。                                                                                                                          | `api/src/leaves/leave-upload.controller.ts`、`app/lib/features/requests/presentation/leave_request_form_screen.dart`                                                                                                    |
| ~~Admin 個人設定頁~~    | ✅ 已完成 — `ProfilePage.tsx` 顯示使用者資訊 + 變更密碼 Modal，路由 `/profile`，側欄與 Header 下拉選單已加入入口。                                                                                                                                             | `admin/src/pages/ProfilePage.tsx`、`admin/src/router/index.tsx`                                                                                                                                                         |
| ~~免打卡員工設定~~      | ✅ 已完成 — 新增 `employees.no_clock_required` 欄位，老闆與免打卡員工皆不跑異常偵測；報表採策略 B（列出但不計異常）；Admin 表單可切換；App 打卡頁/月曆顯示專屬說明。詳見 [specs/attendance-rules.md §10](specs/attendance-rules.md#十免打卡員工clock-exempt)。 | `api/src/database/migrations/1700000030000-AddNoClockRequired.ts`、`api/src/attendance/anomaly-detection.service.ts`、`admin/src/pages/EmployeesPage.tsx`、`app/lib/features/clock_in/presentation/checkin_screen.dart` |

### 延後實作

| 項目               | 現況                                                                                                                    | 依據                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ~~排程提醒類通知~~ | ✅ 已完成 — 新增 `ReminderPayload` 模板、`sendReminderToMany()`、上班提醒 08:30 / 下班提醒 18:00 Cron Job（週一至五）。 | `api/src/attendance/attendance-cron.service.ts`、`api/src/notifications/`     |
| ~~批次異常偵測~~   | ✅ 已完成 — `POST /anomalies/batch-detect` 掃描日期區間缺勤/缺下班卡，排除假日週末，防重複機制。                        | `api/src/anomaly/anomaly.service.ts`、`api/src/anomaly/anomaly.controller.ts` |

### 已完成的架構改善（2026-04 改善計劃 P0–P6）

| 專案  | 項目                                                                                                                                             | 狀態  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| API   | DB constraint 修正（attendance.status / anomaly_type）、集中狀態常數                                                                             | ✅ P0 |
| API   | 全域 ThrottlerGuard、LINE Web loginCode 流程、綁定碼雜湊儲存與鎖定、上傳 magic bytes + UUID 檔名、申請單詳情 ownership 檢查                      | ✅ P1 |
| API   | Cron Asia/Taipei 時區、DB 分散式鎖（cron_locks）、簽核流程一致性交易                                                                             | ✅ P2 |
| API   | StorageModule、WorkCalendarService、CompanySettingsService（5 分 TTL cache）、AttendanceService 拆分、ReportsService 拆分                        | ✅ P3 |
| API   | 報表 SQL overlap 查詢、通知批次查 recipient/device、假期額度批次 upsert、複合索引                                                                | ✅ P4 |
| API   | lint:check / typecheck / audit:high CI、pnpm-lock 移除、ESLint 0 warning                                                                         | ✅ P5 |
| Admin | LINE Web 登入（/auth/callback + loginCode exchange）、未綁定提示頁                                                                               | ✅ P6 |
| App   | Auth refresh Completer mutex、FCM device token lifecycle、serverDateProvider、CheckinScreen 拆分、AppLogger、error code 統一、離線判斷改型別判斷 | ✅    |

### 待開始（上線前工作）

| 專案    | 項目                                                                                           | 依據                                            |
| ------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Admin   | Table 虛擬捲動（大資料量效能）、平板響應式調整                                                 | 開源後效能與響應式優化候選                     |
| Admin   | Render Static Site 部署驗證、LINE Console Callback URL 設定、UAT                               | `admin/docs/DEPLOYMENT.md`                      |
| App     | Android / iOS 明文傳輸設定移除（改 HTTPS only）—— 上線前必做                                   | Mobile 上線前安全檢查                          |
| API/App | Flutter APP 上架（TestFlight / Play Console）、正式網域 DNS、LINE 通知全情境測試、教育訓練文件 | 正式部署前檢查                                  |

## 建議實作任務

以下為尚未完成的剩餘工作項目。

### 1. Admin 剩餘優化

- 視資料量評估是否需要 Table 虛擬捲動。
- 補齊平板版型與主要表單/表格的響應式修正。

### 2. Admin 上線前工作

- 完成正式環境 API URL 切換。
- Render Static Site 部署驗證。
- UAT 測試。

### 3. API / App 上線前工作

- 先補效能觀察與快取策略，再做壓測。
- 確認正式網域、DNS 與環境變數切換流程可重複執行。
- 規劃 APP 上架流程、審核所需素材與測試通道。
- 完成 LINE 通知全情境測試後，再整理教育訓練文件。

## 目前文件策略

- 跨專案現況：以本檔與 [system-overview.md](system-overview.md) 為主。
- 業務規則：以 `docs/specs/` 下的規格為主。
- 子專案文件：只保留建置、部署、操作或子專案規格仍需要的公開文件。
