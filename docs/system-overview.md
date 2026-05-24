# 差勤管理系統總覽

本文件以目前工作區中的實際程式碼為準，整理 API、Admin、App 三個子專案的邊界、模組與整合點。

## 工作區與 Git 結構

目前工作區包含四個獨立 Git 倉庫，集中放在同一個 workspace 中：

| 倉庫  | 路徑     | 角色                                          |
| ----- | -------- | --------------------------------------------- |
| API   | `api/`   | NestJS 後端、商業規則、資料存取、通知與排程。 |
| Admin | `admin/` | React 管理後台與員工自助服務網頁入口。        |
| App   | `app/`   | Flutter 員工 App 與 Web E2E 測試。            |
| Docs  | `docs/`  | 規格、索引、現況與歷史文件。                  |

## 技術棧

| 層級     | 技術                                                                   |
| -------- | ---------------------------------------------------------------------- |
| API      | NestJS 11、TypeORM、PostgreSQL、Swagger、Schedule、ExcelJS             |
| Admin    | React 19、Vite、Ant Design 6、TanStack Query、React Router 7、Recharts |
| App      | Flutter、Riverpod、Dio、go_router、Firebase Messaging、LINE SDK        |
| 外部服務 | Supabase、LINE Login、LINE Messaging API、Firebase Cloud Messaging     |

## 系統分層

### API

API 是所有商業規則的核心實作，`api/src/app.module.ts` 目前已掛載以下主模組：

- `auth/`：帳密登入、Refresh Token、LINE Login（Web 已改一次性 loginCode 流程）、LINE 綁定（錯誤鎖定）、變更密碼、解除綁定、FCM 裝置註冊/登出。
- `attendance/`：職責已拆為 `AttendanceClockService`（打卡）、`AttendanceQueryService`（查詢）、`AttendanceLocationService`（位置驗證）、`AttendanceSettlementService`（每日結算）；排程含 23:30 缺卡、08:30 上班提醒、18:00 下班提醒，皆以 Asia/Taipei 時區執行，並有 DB 分散式鎖防重複。
- `calendar/`：`WorkCalendarService` 統一工作日、假日、補班日判定，供 attendance、reports 共用。
- `settings/`：`CompanySettingsService` 含 5 分鐘 TTL cache，供打卡、GPS 圍欄、異常偵測使用。
- `storage/`：`SupabaseStorageService` 獨立模組，供外勤照片與請假附件共用；上傳改為 magic bytes 驗證 + UUID 檔名。
- `anomaly/`：異常查詢、處理與統計。
- `approval/`：跨請假/加班/補卡的統一簽核入口，包含待簽核與已簽核歷史查詢。
- `leaves/`、`overtime/`、`makeup/`：三種申請單與狀態流轉。
- `reports/`：每日總覽、月報表、薪資輔助、年度統計、自訂區間、Excel 匯出；職責已拆為 `ReportQueryService`、`PayrollCalculationService`、`ExcelExportService`。
- `notifications/`：LINE、FCM、Email 三管道通知與通知紀錄。
- `company/`、`departments/`、`employees/`、`shifts/`、`leave-types/`、`leave-seniority/`、`leave-balances/`、`holidays/`：基礎資料管理。

### Admin

Admin 是管理者使用的 Web 後台，同時提供員工自助服務頁面。路由入口在 `admin/src/router/index.tsx`，目前分成三類：

- 登入：帳密登入與 LINE Web 登入（`/auth/callback` 接 loginCode、`/auth/line-binding` 提示頁）。
- 員工自助：`/my/leave-requests`、`/my/overtime-requests`、`/my/makeup-requests`、`/my/leave-balances`。
- 管理與簽核：`/approvals`、全員請假/加班/補卡紀錄；簽核中心已簽核頁籤支援年度、表單種類、申請人篩選與表格分頁。
- 報表與異常：`/anomalies`、`/reports/daily`、`/reports/monthly`、`/reports/payroll`、`/reports/anomaly-stats`、`/reports/annual`、`/reports/custom-range`。

### App

Flutter App 的實際路由入口在 `app/lib/router/app_router.dart`，目前包含：

- 登入與 LINE 綁定：`/login`、`/line-bind`。
- 打卡與出勤：`/home`、`/calendar`、`/calendar/report`。
- 申請單：`/requests` 與三種新增/詳情頁。
- 通知：`/notifications`。
- 個人：`/profile`。
- 簽核：`/approvals` 與簽核明細；已簽核頁籤支援年度、表單種類、申請人篩選與捲動載入。

## 目前已落地的核心能力

### 認證與帳號

- Admin 已有帳密登入與 LINE Web 登入（loginCode + POST /auth/line/exchange 流程，token 不出現在 URL）。
- App 已有帳密登入、LINE Login、LINE 綁定頁；Auth refresh 已加 Completer mutex 防並發重複 refresh；FCM device token 登出時自動 deregister。
- API LINE 綁定碼以 SHA-256 雜湊儲存；錯誤 5 次鎖定 15 分鐘。
- API 已提供 `PATCH /auth/password`、`DELETE /auth/line`、`POST /auth/device`、`DELETE /auth/device`，App 個人頁已串接。

### 打卡與異常

- API 已實作 GPS、Wi-Fi、外勤三種打卡路徑。
- 若公司設定了 `wifiSsid`，辦公室打卡以 Wi-Fi 為必要條件；未設定時才退回 GPS-only。
- 程式碼目前仍保留「12:00 後視為下午半天班、13:30 後算遲到、17:30 應下班」規則。
- 月打卡資料已回傳 `summary`、`clockInMethod`、`clockOutMethod`、`workHours`、`photoUrl`。
- 老闆（`role=99`）與免打卡員工（`employees.no_clock_required=true`）皆透過 `isClockExempt()` 統一豁免，詳見 [specs/attendance-rules.md §10](specs/attendance-rules.md)。

### 申請、簽核與通知

- 請假、加班、補卡三種申請在 API、Admin、App 都已可提交、查詢、撤銷與簽核。
- 已簽核歷史列表已改為 API server-side pagination；Admin 與 App 共用年度、表單種類、申請人篩選，其中申請人候選只回傳目前簽核者曾處理過的人員。
- App 端有通知中心、未讀數量與申請單跳轉。
- API 有通知紀錄與多管道傳送，但排程提醒類通知未作為目前主功能列入現況文件。

### 報表

- Admin 目前已有每日總覽、月報表、薪資輔助、異常統計、年度統計、自訂區間報表頁面。
- API 端對應提供 JSON 與 Excel 匯出能力。

## 規格來源

以下文件仍是目前應優先遵循的規格來源：

- [specs/attendance-rules.md](specs/attendance-rules.md)：打卡、遲到、早退、加班與隔夜規則。
- [specs/請假與補刷卡辦法.md](specs/請假與補刷卡辦法.md)：假別、請假單位與補卡規則。
- [current-state.md](current-state.md)：跨專案實作現況與未完成項目。

後續功能差距請以 [features/feature-matrix.md](features/feature-matrix.md) 與 [roadmap/open-source-feature-gap.md](roadmap/open-source-feature-gap.md) 為準。
