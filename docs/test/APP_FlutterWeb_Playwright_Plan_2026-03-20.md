# APP Flutter Web + Playwright 測試規劃

最後更新：2026-03-20

## 目標

在不依賴真實裝置能力的前提下，使用 Flutter Web + Playwright 建立 APP 的第一批可重複自動化回歸測試。

## 前提確認

- Flutter Web 編譯：`flutter build web` 已成功。
- 第一批不覆蓋 mobile-only 功能：GPS / Wi-Fi / 相機 / LINE App / 推播 / 本地通知。

## 測試範圍

### Phase A：登入與基本導覽

- LoginScreen
  - 帳密登入成功
  - 錯誤帳密提示
  - 空白驗證
- MainScaffold
  - 登入後底部導覽可見
  - 申請單 / 出勤紀錄 / 通知 / 個人可導航

### Phase B：申請單核心流程

- RequestsScreen
  - 三個 tab 切換
  - 列表顯示與空狀態
- LeaveRequestFormScreen
  - 新增整天事假
  - 半天 / 小時假欄位切換
  - 表單必填與日期規則
- OvertimeRequestFormScreen
  - 新增未來日期加班
  - 時數自動計算
- MakeupRequestFormScreen
  - 日期限制
  - 透過 query params 帶入資料
- RequestDetailScreen
  - 詳情顯示
  - 待審核單據可撤銷

### Phase C：查詢頁

- AttendanceCalendarScreen
  - 月曆載入
  - 點日顯示詳情
  - 異常日快速補卡入口導頁
- MonthlyReportScreen
  - 月份切換
  - 統計卡與明細列表顯示
- NotificationsScreen
  - 列表顯示
  - 已讀 / 未讀切換
  - 點通知導向詳情
- ProfileScreen
  - 個人資訊與快捷入口
  - 登出

## 第一批測試案例

### 批次 1：可快速落地的 smoke tests

1. `TC-APP-WEB-LOGIN-01` 帳密登入成功
2. `TC-APP-WEB-LOGIN-02` 帳密錯誤提示
3. `TC-APP-WEB-REQ-01` 申請單首頁三個 tab 顯示與切換
4. `TC-APP-WEB-LEAVE-01` 新增整天事假申請
5. `TC-APP-WEB-OT-01` 加班表單時數自動計算
6. `TC-APP-WEB-MK-01` 補卡日期限制與 query params 帶入
7. `TC-APP-WEB-PROF-01` 個人頁快捷入口與登出

### 批次 2：資料查詢與導頁

1. `TC-APP-WEB-CAL-01` 月曆載入與選日詳情
2. `TC-APP-WEB-CAL-02` 異常日快速補卡導頁
3. `TC-APP-WEB-RPT-01` 月報表月份切換
4. `TC-APP-WEB-NTF-01` 通知列表與全部已讀
5. `TC-APP-WEB-NTF-02` 點通知導向申請詳情

## Playwright 實作策略

- 測試框架：`@playwright/test`
- 啟動方式：由 Playwright 先執行 `flutter build web`，再以靜態 HTTP server 提供 `build/web`
- 測試資料：優先重用既有 API seed 帳號與測試環境資料
- 定位策略：優先使用 Flutter Web semantics tree 的 `role` / `label`；必要時配合自訂 bootstrap 與 E2E semantics 模式

## 已知風險

- Flutter Web DOM 結構與一般 React/Vue 不同，若 Widget 沒有足夠語意資訊，locator 可能不穩定。
- LINE / 打卡 / 推播功能不能拿 web 結果替代 mobile 驗證。
- 若首頁 `/home` 的裝置 plugin 行為在 web 有執行期差異，測試入口應盡量從 `/login` 後切往非打卡頁。

## 本次執行目標

1. 建立 app Playwright 基本結構。
2. 落地第一批 smoke tests。
3. 至少完成一次實跑，記錄目前可通過與待修項目。

## 2026-03-21 實跑結果

最新驗證結果：`7 passed (1.9m)`

### 已完成並通過

1. `TC-APP-WEB-LOGIN-01` 帳密登入成功
2. `TC-APP-WEB-LOGIN-02` 錯誤帳密提示
3. `TC-APP-WEB-REQ-01` 申請單首頁三個 tab 顯示與切換
4. `TC-APP-WEB-PROF-01` 個人頁快捷入口與登出
5. `TC-APP-WEB-MK-01` 補卡日期限制與 query params 帶入
6. `TC-APP-WEB-OT-01` 加班表單時數自動計算
7. `TC-APP-WEB-LEAVE-01` 新增整天事假申請

### 本輪新增驗證重點

- `MakeupRequestFormScreen` 已確認可透過 query params 帶入 `date` 與 `type=clock_out`
- 補卡日期超過系統日期往前 3 天時，前端會阻擋送出並顯示對應驗證訊息
- Flutter Web 的時間選擇器在 smoke test 中以驗證穩定預設值 `18:00` 為主，避免使用不穩定的文字輸入互動
- `OvertimeRequestFormScreen` 已確認可建立未來日期，並在設定 `09:00` 到 `18:00` 後穩定顯示 `預計加班：9 小時`
- Material date/time picker 在 Flutter Web smoke test 中可透過 `Enter Date` 與 `Hour` / `Minute` 文字輸入模式穩定操作
- `LeaveRequestFormScreen` 已確認可穩定走 `事假 -> 整天 -> 同日起訖日 -> 送出申請` 路徑，並顯示 `請假申請已送出`
- Flutter Web 的日期區間 picker 在 input mode 下可使用 `Start Date` / `End Date`，其中 `End Date` 需用實際鍵入事件而非單純 `fill()` 才能穩定寫入

### 本輪為了讓 Flutter Web 測試可落地所做的修正

- APP：Web E2E 模式下跳過 Firebase / LINE 初始化，避免未設定 Web 平台整合時阻斷 UI 啟動
- APP：補上 Flutter Web semantics 啟動與 bootstrap 設定，讓 Playwright 可透過 accessibility tree 定位
- APP：修正 `web/flutter_bootstrap.js` 的 Flutter 模板佔位符，避免 Web build 成功但 app 無法初始化
- APP：修正 `LeaveType` 對 numeric string 欄位 (`maxDays` / `minUnitValue` / `sortOrder`) 的解析，避免請假頁載入假別時型別錯誤
- APP：修正 `LeaveBalance` / `LeaveRequest` / `OvertimeRequest` 對數值字串的解析，避免 Web 端載入申請資料時發生型別錯誤
- API：補上 `http://127.0.0.1:4173` / `http://localhost:4173` 的 CORS 放行，並改為明確 allowlist callback

### 目前結論

- Flutter Web + Playwright 已可作為 APP 第一批非裝置依賴流程的自動化回歸基礎
- 已有 7 個 smoke tests 穩定通過，可作為後續擴充查詢頁流程的基線
- 後續可優先擴充到月曆、月報表、通知頁等查詢流程，再延伸到撤銷、詳情與跨頁資料驗證
