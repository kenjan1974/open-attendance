# 開發進度追蹤

> 此檔保留 API 細部歷程；跨專案現況請先看 `../../docs/current-state.md`。

> 每完成一個功能 / PR，請更新此文件。
> 讓下次開啟 Claude Code 的 Agent 能立即知道系統目前有哪些功能。

---

## Phase 0：環境建置 ✅ 完成（2026-02）

### 已完成項目

#### NestJS 骨架

- [x] 建立 NestJS 11 + TypeScript 5 專案
- [x] ESLint + Prettier 設定
- [x] `main.ts`：Helmet、Compression、CORS、GlobalPrefix `api/v1`、ValidationPipe
- [x] Swagger 文件（非 production 自動啟用）路徑：`/api-docs`
- [x] `app.module.ts`：ConfigModule（`.env.{NODE_ENV}`）、ThrottlerModule、ScheduleModule、TypeORM 連線
- [x] `GET /api/v1/health`：健康檢查 endpoint

#### 已安裝套件（主要）

- [x] `@nestjs/typeorm` + `typeorm` + `pg`
- [x] `@nestjs/passport` + `passport-jwt` + `passport-local`
- [x] `@nestjs/swagger` + `swagger-ui-express`
- [x] `@nestjs/schedule`（Cron Jobs）
- [x] `@nestjs/bull` + `bull`（Queue）
- [x] `@nestjs/throttler`（Rate Limiting）
- [x] `helmet` + `compression`
- [x] `bcryptjs`（密碼雜湊）
- [x] `jsonwebtoken`（JWT）
- [x] `class-validator` + `class-transformer`

#### 設定文件

- [x] `.env.example`（所有環境變數範本）
- [x] `Dockerfile`
- [x] CI/CD 設定（Render 部署）

---

## Phase 1：基礎資料管理 ✅ 完成（2026-03）

### 啟動方式

```bash
# 後端
cd /home/jinx/projects/attendance/api
npm run start:dev        # http://localhost:3000
# Swagger: http://localhost:3000/api-docs

# 前端
cd /home/jinx/projects/attendance/admin
npm run dev              # http://localhost:5173
```

> 前端開發身份：`.env.development` 中 `VITE_DEV_EMPLOYEE_ID` 已設定管理員 UUID

### 測試建議順序

1. **公司設定** (`/company`) → 填入公司名稱確認可儲存
2. **部門管理** (`/departments`) → 新增幾個部門
3. **班別設定** (`/shifts`) → 測試固定班/彈性班切換
4. **員工管理** (`/employees`) → 新增員工，綁定部門/班別
5. **假別設定** (`/leave-types`) → 確認 6 筆 Seed 資料
6. **年資特休** (`/leave-seniority`) → 確認 Seed 規則，試預覽功能
7. **假期額度** (`/leave-balances`) → 選 2026 年 → 點「初始化特休額度」
8. **行事曆** (`/holidays`) → 確認 2026 年 12 筆國定假日

### 已完成項目

#### 後端 API（`api/src/`）

- [x] **CompanyModule** `GET/PUT /api/v1/company-settings`
- [x] **DepartmentsModule** `CRUD /api/v1/departments`（含刪除保護：有員工 → 409）
- [x] **EmployeesModule** `CRUD /api/v1/employees`（分頁搜尋、bcrypt 密碼、停用保護）
- [x] **ShiftsModule** `CRUD /api/v1/shifts`（固定班/彈性班動態欄位驗證、刪除保護）
- [x] **LeaveTypesModule** `CRUD /api/v1/leave-types`（含 `PATCH /:id/toggle`）
- [x] **LeaveSeniorityModule** `CRUD /api/v1/leave-seniority-rules`（含 `POST /preview`）
- [x] **LeaveBalancesModule** `GET/PUT /api/v1/leave-balances`（含 `POST /initialize` 批次初始化）
- [x] **HolidaysModule** `CRUD /api/v1/holidays`（year 必填、含 `POST /import` 批次匯入）

#### 前端管理後台（`admin/src/`）

- [x] **MainLayout** 側邊選單 + Header，8 個路由
- [x] **API Types** (`src/api/types.ts`) 所有模組型別
- [x] **TanStack Query Hooks** (`src/api/hooks/`) 8 個模組 hooks
- [x] **CompanySettingsPage** 表單頁，儲存後 toast
- [x] **DepartmentsPage** 表格 + Modal（含主管 Select、刪除錯誤提示）
- [x] **ShiftsPage** 表格 + Modal（固定班/彈性班動態表單）
- [x] **EmployeesPage** 表格 + Drawer（分頁、搜尋篩選、停用保護）
- [x] **LeaveTypesPage** 表格 + Modal（啟用/停用 toggle）
- [x] **LeaveSeniorityPage** 表格 + 年資預覽功能
- [x] **LeaveBalancesPage** Inline 編輯核給天數 + 初始化特休按鈕
- [x] **HolidaysPage** 年份 Tabs + 新增/刪除假日

---

## Phase 2：登入與身分驗證 🚧 進行中（2026-03）

### Phase 2-BE-A：AuthModule 骨架 + 帳密登入 + Guard ✅ 完成

- [x] `AuthModule` 骨架（module / controller / service）
- [x] `LoginDto` 驗證
- [x] `LocalStrategy`：帳密驗證（bcryptjs compare）
- [x] `JwtStrategy`：Access Token 驗證
- [x] `JwtAuthGuard`：支援 `@Public()` 跳過
- [x] `RolesGuard` + `@Roles()` 裝飾器
- [x] `JwtPayload` 介面（sub, empNo, name, role）
- [x] `POST /auth/login`：帳密登入，回傳 access + refresh token
- [x] `GET /auth/me`：取得當前登入使用者資訊
- [x] `DevAuthGuard` 升級：支援 Bearer JWT + x-employee-id 雙軌認證
- [x] 安裝 `@nestjs/jwt`、`@types/passport-local`

### Phase 2-BE-B：Refresh Token + LINE OAuth + 綁定碼 ✅ 完成

- [x] `POST /auth/refresh`：用 Refresh Token 換新 Access Token
- [x] `POST /auth/logout`：撤銷所有 Refresh Token
- [x] `GET /auth/line`：導向 LINE 授權頁（302 重導向）
- [x] `GET /auth/line/callback`：LINE 授權回呼（已綁定核發 JWT / 未綁定導向綁定頁）
- [x] `POST /auth/line/mobile`：APP 端 LINE 登入（已綁定回傳 JWT / 未綁定回傳 tempToken）
- [x] `POST /auth/line/binding-code`：管理員生成 6 位數綁定碼（5 分鐘有效）
- [x] `POST /auth/line/bind`：員工完成 LINE 綁定（驗證 tempToken + 綁定碼）
- [x] `POST /auth/device`：註冊裝置 FCM Token（upsert）

### Phase 2-BE-C：套用 Guard 至 Phase 1 API ✅ 完成

- [x] 移除 DevAuthGuard，全域套用 JwtAuthGuard + RolesGuard（APP_GUARD）
- [x] 各 Controller 加上 `@Roles()`（admin=1, employee=2, boss=99）
- [x] Swagger Bearer Auth scheme（`main.ts` addBearerAuth）

### Phase 2-FE-A：React 管理後台登入 ✅ 完成

- [x] LoginPage + Token 管理（localStorage）+ 路由保護（ProtectedRoute）
- [x] Header 使用者資訊（UX-4）：名稱 + 角色標籤 + 登出下拉選單
- [x] API Client Bearer Token 攔截器 + Refresh Token 自動續簽佇列

### Phase 2-APP-A：Flutter APP 登入 ✅ 完成

- [x] Flutter 專案初始化
- [x] 帳密登入 + LINE SDK + 綁定引導頁

---

## Phase 3：APP 打卡功能 ✅ 完成（2026-03）

### Phase 3-BE：後端 AttendanceModule ✅ 完成

- [x] `AttendanceModule` 骨架（module / controller / service）
- [x] `GeoFenceService`：Haversine GPS 圍欄計算
- [x] `AnomalyDetectionService`：即時異常偵測（遲到/早退/加班/工時不足）
- [x] `ClockInDto` / `ClockOutDto` / `MonthlyQueryDto` DTO 驗證
- [x] `POST /attendance/clock-in`：上班打卡（GPS/Wi-Fi/外勤三路徑）
- [x] `POST /attendance/clock-out`：下班打卡（含早退偵測）
- [x] `GET /attendance/today`：查詢當日打卡狀態
- [x] `GET /attendance/monthly`：查詢當月打卡列表
- [x] GPS 圍欄驗證（非外勤打卡時）
- [x] Wi-Fi SSID 驗證（非外勤打卡時）
- [x] 重複打卡防呆（409 Conflict）
- [x] 即時異常偵測：固定班遲到/早退、彈性班工時不足、加班偵測
- [x] `GET /company` 公開端點（APP 用，所有登入使用者可存取 GPS/Wi-Fi 設定）

### Phase 3-APP：Flutter 打卡頁 + 月曆頁 ✅ 完成

- [x] `LocationService`：GPS 定位服務
- [x] `AttendanceApiService` + Providers（companySettings / todayAttendance / monthlyAttendance）
- [x] `CheckinScreen`：大圓形按鈕、GPS 狀態指示、Wi-Fi 判斷、外勤拍照流程
- [x] `AttendanceCalendarScreen`：table_calendar 月曆 + 顏色標示 + 月統計 + 日期詳情
- [x] 邊界防呆：無 GPS 權限引導、無網路提示、重複打卡錯誤處理

### 已知待辦（Phase 3 延伸）

- [x] 批次異常偵測 Cron Job（每日 23:30 檢查未打下班卡）
- [x] Wi-Fi 必要驗證改造（Wi-Fi 連接指定 SSID 成為辦公室打卡必要條件）
- [ ] 異常列表 API、一鍵修正 API（Phase 4 實作）

---

## Phase 3.6：Wi-Fi 必要驗證改造 ✅ 完成（2026-03）

### 變更摘要

Wi-Fi 連接指定 SSID 成為辦公室打卡的**必要條件**，GPS 降級為輔助審計資料。
未連上指定 Wi-Fi 一律視為範圍外打卡（需走外勤流程）。
公司未設定 wifiSsid 時退回 GPS-only 模式（向下相容）。

### 已完成項目

#### 後端 API

- [x] **Migration** `1700000020000-AddWifiSsidToAttendance`：attendance 新增 `clock_in_wifi_ssid`、`clock_out_wifi_ssid` 審計欄位
- [x] **Entity** `attendance.entity.ts`：新增 `clockInWifiSsid`、`clockOutWifiSsid` 欄位
- [x] **Service** `attendance.service.ts`：新增 `validateLocationAndWifi()` 統一驗證方法，取代原分離的 GPS/Wi-Fi 驗證
- [x] **Anomaly** `anomaly-detection.service.ts`：新增 `detectWifiAnomaly()` Wi-Fi 異常偵測（`wifi_anomaly` 類型）

#### Flutter APP

- [x] **WifiService** `wifi_service.dart`：封裝 `getCurrentSsid()` + `isWifiEnabled()`
- [x] **CheckinScreen** 改寫：Wi-Fi 必要模式判斷、Wi-Fi 未開啟提醒對話框、wifiSsid 永遠傳送
- [x] **位置狀態 UI**：紅色（Wi-Fi 未開啟）/ 橘色（未連公司 Wi-Fi）/ 綠色（已連公司 Wi-Fi）

#### Admin 後台

- [x] **CompanySettingsPage**：Wi-Fi SSID 欄位加上 Tooltip 說明

### 核心規則

| #   | 場景                        | 結果                                   |
| --- | --------------------------- | -------------------------------------- |
| 1   | 手機 Wi-Fi 未開啟           | APP 提醒開啟 Wi-Fi，不開則只能外勤打卡 |
| 2   | Wi-Fi 開啟但未連上指定 SSID | 範圍外 → 外勤打卡                      |
| 3   | 已連指定 Wi-Fi + GPS 圍欄內 | 正常打卡 (method=wifi)                 |
| 4   | 已連指定 Wi-Fi + GPS 圍欄外 | 正常打卡 (Wi-Fi 優先，GPS 僅記錄)      |
| 5   | GPS 圍欄內但無 Wi-Fi        | 範圍外 → 外勤打卡 (防樓下打卡)         |
| 6   | 公司未設定 wifiSsid         | 退回 GPS-only 模式 (向下相容)          |

### API 測試驗證結果（2026-03-16）

| #   | 場景                               | 預期                   | 結果    |
| --- | ---------------------------------- | ---------------------- | ------- |
| 1   | 公司已設定 wifiSsid，無 Wi-Fi 打卡 | 400 拒絕               | ✅ 通過 |
| 2   | 公司已設定 wifiSsid，Wi-Fi 不符    | 400 拒絕               | ✅ 通過 |
| 3   | 外勤打卡（isRemote=true）          | 跳過 Wi-Fi 驗證，200   | ✅ 通過 |
| 4   | 正確 Wi-Fi SSID 打卡               | 200，method=wifi       | ✅ 通過 |
| 5   | 正確 Wi-Fi + GPS 圍欄外            | 200，Wi-Fi 優先        | ✅ 通過 |
| 6a  | 公司未設定 wifiSsid，GPS 圍欄內    | 200，GPS-only 模式     | ✅ 通過 |
| 6b  | 公司未設定 wifiSsid，GPS 圍欄外    | 400 GPS 拒絕           | ✅ 通過 |
| 7   | GPS 圍欄內但無 Wi-Fi               | 400 拒絕（防樓下打卡） | ✅ 通過 |
| 8   | 外勤打卡時 wifi_anomaly 建立       | anomaly_records 寫入   | ✅ 通過 |

### 測試步驟

#### API 測試

```bash
# 啟動 API
cd ~/projects/attendance/api && npm run start:dev

# 1. 公司已設定 wifiSsid，Wi-Fi 正確 → 正常打卡 (method=wifi)
curl -X POST http://localhost:3000/api/v1/attendance/clock-in \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"method":"wifi","wifiSsid":"CompanyWifi","lat":25.0478,"lng":121.5319}'
# 預期：200，clockInMethod=wifi，clockInWifiSsid=CompanyWifi

# 2. 公司已設定 wifiSsid，Wi-Fi 不符 → 400 錯誤
curl -X POST http://localhost:3000/api/v1/attendance/clock-in \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"method":"gps","lat":25.0478,"lng":121.5319}'
# 預期：400「請連接公司 Wi-Fi 後再打卡，或選擇外勤打卡」

# 3. 公司已設定 wifiSsid，外勤打卡 → 跳過 Wi-Fi 驗證
curl -X POST http://localhost:3000/api/v1/attendance/clock-in \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"method":"gps","lat":25.0478,"lng":121.5319,"isRemote":true}'
# 預期：200，isRemote=true

# 4. 公司未設定 wifiSsid → GPS-only 模式
# 先清除公司設定中的 wifiSsid，再測試 GPS 打卡
curl -X POST http://localhost:3000/api/v1/attendance/clock-in \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"method":"gps","lat":25.0478,"lng":121.5319}'
# 預期：200，走 GPS 圍欄驗證

# 5. 確認 attendance 記錄有 Wi-Fi SSID 審計欄位
# 查詢 DB：SELECT clock_in_wifi_ssid, clock_out_wifi_ssid FROM attendance WHERE date = CURRENT_DATE;

# 6. 確認 wifi_anomaly 異常紀錄建立
# 查詢 DB：SELECT * FROM anomaly_records WHERE anomaly_type = 'wifi_anomaly';
```

#### APP 測試（實機）

1. **Wi-Fi 未開啟**：關閉手機 Wi-Fi → 開啟 APP 打卡頁 → 應顯示紅色「請開啟 Wi-Fi」→ 點擊打卡 → 彈出提醒對話框
2. **連錯 Wi-Fi**：連接非公司 Wi-Fi → 打卡頁應顯示橘色「未連接公司 Wi-Fi（外勤模式）」→ 打卡走外勤流程
3. **連正確 Wi-Fi**：連接公司指定 SSID → 打卡頁應顯示綠色「已連接公司 Wi-Fi（SSID）✓」→ 打卡成功
4. **GPS 圍欄內但無公司 Wi-Fi**：在公司 GPS 範圍內但連接其他 Wi-Fi → 應進入外勤模式（防樓下打卡）
5. **公司未設定 wifiSsid**：管理後台清除 Wi-Fi SSID → APP 打卡頁應退回 GPS-only 判斷模式

#### Admin 後台測試

1. 開啟公司設定頁 → Wi-Fi SSID 欄位應顯示 Tooltip：「設定後，員工必須連接此 Wi-Fi 才能辦公室打卡。留空則僅使用 GPS 驗證。」
2. 填入 SSID 後儲存 → API 打卡應啟用 Wi-Fi 必要驗證
3. 清空 SSID 後儲存 → API 打卡應退回 GPS-only 模式

---

## Phase 3.5：Bug 修復與體驗優化 ✅ 完成（2026-03）

### 修復項目

- [x] **API 離線 APP 凍結修復**：減少 Dio timeout 至 10 秒、Auth 初始化不依賴 API 回應、打卡頁離線時顯示友善提示與重連按鈕
- [x] **LINE 登入 400 錯誤修復**：修正 Flutter 端 `status == 'success'` → `'bound'`、新增 DioException 錯誤處理
- [x] **Admin LINE 綁定功能**：員工管理頁新增「LINE綁定」按鈕（產生 6 位數綁定碼）、「解綁」按鈕、編輯抽屜顯示 LINE 綁定狀態
- [x] **打卡防誤按**：新增確認對話框（上班/下班打卡前須確認）、`_isProcessing` 防重複點擊鎖
- [x] **假日/週末判斷**：打卡狀態計算時跳過假日/週末的遲到/早退判定、支援補班日（`makeup_workday`）
- [x] **未打下班卡偵測**：新增 `AttendanceCronService`（每日 23:30 Cron Job）、工作日未打下班卡標記 `missing_clock_out`
- [x] **Flutter 新狀態支援**：出勤紀錄頁新增 `missing_clock_out`（未打下班卡）狀態顏色與標籤
- [x] **API Employee 更新 DTO**：新增 `lineUserId`、`lineDisplayName`、`lineBindingAt` 欄位支援（解除 LINE 綁定）

---

## Phase 3.7：外勤打卡照片上傳與主管通知 ✅ 完成（2026-04）

- [x] `SupabaseStorageService`：透過 Supabase Storage REST API 上傳照片至 `profile-photos/remote-clocks/` 子目錄
- [x] `POST /attendance/upload-photo`：照片上傳端點（限 5MB、jpeg/png/webp）
- [x] `GET /attendance/today`、`GET /attendance/monthly`：回傳 `photoUrl` 欄位
- [x] `GET /reports/daily-overview`：回傳 `photoUrl` 欄位
- [x] 外勤打卡後自動通知部門主管（LINE + FCM + Email，非阻塞）
- [x] 環境變數新增：`SUPABASE_URL`、`SUPABASE_SERVICE_ROLE_KEY`

---

## Phase 4：異常管理、報表與通知 ✅ 完成（2026-03）

### Phase 4-A：異常管理模組（AnomalyModule）✅ 完成（2026-03）

- [x] **AnomalyController**：異常紀錄 CRUD API
  - [x] `GET /anomalies` — 異常列表（分頁 + 篩選：員工、日期範圍、類型、狀態）
  - [x] `GET /anomalies/:id` — 異常詳情
  - [x] `PATCH /anomalies/:id/resolve` — 管理員處理異常（approve/dismiss/waive）
  - [x] `GET /anomalies/stats` — 異常統計（各類型數量、趨勢）
- [x] **AnomalyService**：異常處理邏輯
  - [x] 異常列表查詢（支援多維度篩選）
  - [x] 異常自動分類（warning / critical）— 由 AnomalyDetectionService 產生
  - [x] 異常處理流程（approve / dismiss / waive）
  - [ ] 批次異常偵測（缺勤員工列表、日期範圍重新計算）— 延後
  - [x] 補卡 → 連動 attendance 記錄修正（`onApproved()` 已於 `makeup-requests.service.ts` 實作）
- [x] **Admin 異常管理頁面**
  - [x] 異常列表頁（表格 + 篩選 + 狀態 Badge）
  - [x] 異常處理 Modal（附備註、處理類型選擇：核准/忽略/豁免）
  - [x] 異常統計 Dashboard 卡片（待處理/已處理/遲到/早退）

### Phase 4-B：補卡申請（MakeupModule）✅ 完成（2026-03）

- [x] **補卡申請 API**
  - [x] `POST /makeup-requests` — 員工提交補卡申請
  - [x] `GET /makeup-requests` — 查詢補卡申請列表
  - [x] `POST /makeup-requests/:id/approve` — 管理員核准
  - [x] `POST /makeup-requests/:id/reject` — 管理員拒絕
- [x] **Flutter 補卡申請頁面**
- [x] **Admin 補卡管理頁面**

### Phase 4-C：請假申請（LeavesModule）✅ 完成（2026-03）

- [x] **請假 API**
  - [x] `POST /leave-requests` — 員工提交請假申請
  - [x] `GET /leave-requests` — 請假列表
  - [x] `POST /leave-requests/:id/approve` — 核准
  - [x] `POST /leave-requests/:id/reject` — 拒絕
- [x] **Flutter 請假頁面**（含假期餘額顯示）
- [x] **Admin 請假管理頁面**

### Phase 4-D：加班管理（OvertimeModule）✅ 完成（2026-03）

- [x] **加班 API**
  - [x] `POST /overtime-requests` — 加班申請
  - [x] `GET /overtime-requests` — 加班列表
  - [x] `POST /overtime-requests/:id/approve` — 核准
  - [x] `POST /overtime-requests/:id/reject` — 拒絕
- [x] **Flutter 加班申請頁面**
- [x] **Admin 加班管理頁面**

### Phase 4-E：報表模組（ReportsModule）✅ 完成（2026-03）

- [x] **ReportsController**（角色限制：admin / boss）
  - [x] `GET /reports/daily-overview` — 每日出勤總覽（預設今日，可指定日期）
  - [x] `GET /reports/monthly` — 月出勤報表（所有員工當月統計，支援部門篩選）
  - [x] `GET /reports/monthly/export` — 月出勤報表匯出 Excel（exceljs）
  - [x] `GET /reports/payroll` — 薪資輔助報表（含遲到扣薪單位、假別薪資分類、加班類型分類）
  - [x] `GET /reports/payroll/export` — 薪資輔助報表匯出 Excel
- [x] **Admin 報表頁面**
  - [x] 每日出勤總覽（`/reports/daily`）：DatePicker 切換日期、摘要統計卡片、全員出勤 Table
  - [x] 月出勤報表（`/reports/monthly`）：年月選擇、部門篩選、匯出 Excel
  - [x] 薪資輔助報表（`/reports/payroll`）：年月選擇、匯出 Excel
  - [x] 側邊欄新增「報表中心」群組（每日總覽 / 月報表 / 薪資輔助）

### Phase 4-F：通知模組（NotificationsModule）✅ 完成（2026-03）

- [x] **多通道通知架構**
  - [x] LINE Messaging API channel
  - [x] FCM push channel
  - [x] Email channel
- [x] **通知紀錄** `notification_log` Entity
- [x] **Flutter 通知頁面**
- [ ] **排程通知**（延後至 Phase 5）
  - [ ] 上班打卡提醒（每日排程）
  - [ ] 下班提醒（未打下班卡時通知）
  - [ ] 異常通知（遲到/缺勤即時通知主管）

### Phase 4-G：Bug 修復與業務邏輯修正 ✅ 完成（2026-03）

#### 請假單 — 重複請假防護

- [x] `leave-requests.service.ts`：`create()` 加入日期重疊檢查
  - 同一員工若已有 `pending`/`approved` 的請假單與新申請日期重疊，回傳 400
  - 訊息格式：`與現有請假單日期重疊（YYYY-MM-DD~YYYY-MM-DD）`

#### 請假單 — 假期餘額扣除邏輯重構

- [x] **舊邏輯**：核准後才扣假期餘額
- [x] **新邏輯**：送出即扣、退件/撤銷才還回
  - `create()`：不論是否需要簽核，送出後立即扣除 `usedDays`
  - `cancel()`：撤銷後還回 `usedDays`
  - `reject()`：退件後還回 `usedDays`
  - `approve()`：餘額不再重複扣除，僅發送通知
  - 新增 `adjustBalance(employeeId, leaveTypeId, startDate, deltaDays)` 私有方法（正數扣/負數還，含 `SELECT FOR UPDATE` 並發保護）
  - 新增 `notifyApproved(req)` 私有方法（拆分自舊 `onApproved`）

#### 假期額度 — 特休上限驗證

- [x] `leave-balances.service.ts`：`update()` 加入特休最多 30 天驗證
  - 若 `leaveType.code === 'annual_leave'` 且 `totalDays > 30`，回傳 400
  - 訊息：`特休最多 30 天（勞基法規定）`

---

## 架構改善計劃 P0–P6 ✅ 完成（2026-04）

> 完整進度請見 `docs/spec/improvement-plan.md`。

- [x] **P0** DB constraint 修正（attendance.status / anomaly_type）、集中狀態常數
- [x] **P1** 全域 ThrottlerGuard、LINE Web loginCode 流程（token 不洩漏）、綁定碼 SHA-256 雜湊與鎖定、上傳 magic bytes + UUID 檔名、申請單 ownership 授權
- [x] **P2** Cron Asia/Taipei 時區、DB 分散式鎖（cron_locks）、签核流程一致性交易
- [x] **P3** StorageModule、WorkCalendarService、CompanySettingsService（5 分 TTL cache）、AttendanceService 拆分（Clock/Query/Location/Settlement）、ReportsService 拆分（Query/Payroll/Excel）
- [x] **P4** 報表 SQL overlap 查詢、通知批次查詢、假期額度批次 upsert、複合索引
- [x] **P5** lint:check / typecheck / audit:high CI，pnpm-lock 移除，ESLint 0 warning
- [x] **P6** 跨專案 contract 驗證完成；Admin LINE Web 登入串接；根目錄 docs 同步更新

## Phase 5：優化與上架準備 🔲 待開始

- [ ] API 效能優化（快取、查詢優化）
- [ ] 壓力測試
- [ ] Flutter APP 上架（TestFlight / Play Console）

---

## Phase 6：測試與上線 🔲 待開始

- [ ] UAT 使用者驗收測試
- [ ] 正式網域申請與 DNS 設定
- [ ] LINE 通知情境全面測試
- [ ] 教育訓練文件

---

## 已知問題 / 技術債

（目前無）

## 尚未完成任務規劃

### 1. 批次異常偵測 ✅ 已完成

- [x] `POST /anomalies/batch-detect` — 依日期區間掃描所有在職員工，偵測缺勤與缺下班卡
- [x] 排除假日與週末，僅檢查工作日
- [x] 防重複機制：已存在相同 employeeId+date+anomalyType 的紀錄不重複建立
- [x] AnomalyModule 新增 Attendance、Employee、Holiday entity 注入

### 2. 排程提醒類通知 ✅ 已完成

- [x] `ReminderPayload` 新增 clock_in_reminder / clock_out_reminder / anomaly_alert 類型
- [x] `buildReminderMessage()` 模板函式
- [x] `NotificationsService.sendReminderToMany()` — 發送提醒通知至 LINE/FCM/Email
- [x] `AttendanceCronService.handleClockInReminder()` — 週一至五 08:30 提醒未打上班卡員工
- [x] `AttendanceCronService.handleClockOutReminder()` — 週一至五 18:00 提醒未打下班卡員工

### 3. 效能與上線準備

- Phase 5 先做查詢快取、慢查詢檢視與必要的效能優化。
- 補壓力測試，確認報表與打卡核心 API 在高峰期可承載。
- Phase 6 再完成正式網域、DNS 與 UAT 驗證。

---

## 重要決策記錄

| 日期                                    | 決策                                 | 原因                                                                     |
| --------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------ |
| 2026-02                                 | `synchronize: false`                 | 避免 ORM 自動變更 Production Schema                                      |
| 2026-02                                 | LINE OAuth 為主、帳密為輔            | 台灣用戶 LINE 普及率高，降低登入門檻                                     |
| 2026-02                                 | Render 部署、Supabase 資料庫         | 零硬體投資，免費方案可起步                                               |
| ~~2026-02~~ ~~Bull Queue for 背景任務~~ | ~~推播通知、報表產生等不阻塞主流程~~ | 2026-04 移除：改用 Schedule + cron_locks 分散式鎖，無需 Queue            |
| 2026-03                                 | Wi-Fi 為辦公室打卡必要條件           | GPS 圍欄不足以防止樓下/隔壁大樓打卡，Wi-Fi SSID 可精確判定是否在辦公室內 |
