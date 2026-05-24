# 請假計算與簽核統一修正計畫

建立日期：2026-04-30

狀態：進行中（Phase 1-4 已完成，Phase 5 待補測試與跨端複驗）

關聯文件：

- [請假與補刷卡辦法.md](請假與補刷卡辦法.md)
- [api/TODO.md](../../api/TODO.md)

## 背景

目前請假相關行為存在三個結構性問題：

1. 請假天數與時數由 Admin / App 前端各自計算，API 建單時又直接信任 client 傳入值，造成週末、國定假日、半天假與連續假別容易算出不同結果。
2. 請假送出、假期餘額、差勤統計、薪資計算與異常顯示，雖然多數已由 API 統一彙整，但其來源欄位仍是目前可能錯誤的 `leave_requests.hours` 與 `leave_balances.used_days`。
3. 簽核流程仍保留舊規則，特休被硬編碼為免簽核；而流產假缺少子類型資訊，無法在表單階段自動帶出固定結束日。

本計畫的目標不是只修表單，而是把「請假計算」收斂成 API 的單一真相來源，並讓 Admin、App、報表、薪資、差勤查詢都使用同一套結果。

## 已確認規則

| 需求 ID | 已確認規則                            | 說明                                                                      |
| ------- | ------------------------------------- | ------------------------------------------------------------------------- |
| R1      | 非連續請假起始日與結束日必須是工作日  | 週末、國定假日、公司假日不能作為一般請假單的起迄日。                      |
| R2      | 非連續多日請假只計工作日              | 例如週五請到週一，只計 2 個工作日、16 小時。                              |
| R3      | 連續固定天數假別的起始日必須是工作日  | 產假、流產假可包含假日，但開始申請的第一天必須是工作日。                  |
| R4      | 連續固定天數假別由系統自動帶出結束日  | 產假、流產假不允許手動拆段；結束日可落在週末或國定假日。                  |
| R5      | 流產假需有子類型欄位                  | 表單選擇流產假後，必須再選擇「滿 3 個月 / 2~3 個月 / 未滿 2 個月」。      |
| R6      | 所有請假計算統一由 API 處理           | App / Admin 僅提供輸入與預覽，不自行決定 hours、workdays、endDate。       |
| R7      | 請假單在 pending 階段即扣額度         | 取消或退件才歸還；此規則維持不變，但扣抵量要改為 API canonical 計算結果。 |
| R8      | 特休也需要簽核                        | 不再允許 `annual_leave` 自動核准。                                        |
| R9      | 假日補卡仍可申請                      | 是否有假日加班費以實際打卡與出勤結算為準，不以補卡申請單單獨判定。        |
| R10     | 統計與薪資需與請假 canonical 資料一致 | App 差勤統計、餘額、異常、Admin 報表、薪資都必須可對帳。                  |

## 現況差異與根因

| 面向        | 現況                                                                                   | 風險                               |
| ----------- | -------------------------------------------------------------------------------------- | ---------------------------------- |
| API 建單    | `leave-requests.service.ts` 以曆日差判斷 `leaveDays`，並直接使用 client 傳入的 `hours` | 簽核層級、時數、餘額都會跟著錯     |
| 簽核流程    | `approval-flow.resolver.ts` 對 `annual_leave` 硬編碼免簽核                             | 與最新需求不一致                   |
| Admin 表單  | `MyLeaveRequestFormPage.tsx` 本地計算 `hours`                                          | 與 API / App 可能不一致            |
| App 表單    | `leave_request_form_screen.dart` 本地計算 `hours`                                      | 半天假、多日假與連續假別更容易漂移 |
| 報表 / 薪資 | 報表與薪資多數直接彙總 `leave_requests.hours`                                          | 舊資料若錯，所有下游都會一起錯     |
| 流產假      | 只有 leave type，沒有子類型欄位                                                        | 無法推導固定結束日                 |

## 方案總覽

### 1. API 成為請假計算唯一來源

- 新增共用的 `LeaveCalculationService`，統一產出：
  - canonical `startDate`
  - canonical `endDate`
  - canonical `hours`
  - `chargeDays`
  - `workDays`
  - `requiresApproval`
- `LeaveRequestsService.create()` 改為只接受原始申請條件，內部自行重算並覆寫 `hours` / `endDate`。
- 保留 pending 即扣額度，但 `adjustBalance()` 改吃 canonical `chargeDays`。

### 2. 提供前端預覽 API

- 新增 `POST /leave-requests/preview`。
- Admin / App 在使用者變更假別、日期、單位、流產假子類型時，呼叫 preview API 取得：
  - 是否可送件
  - 自動帶出的結束日
  - 工作日數 / 日曆日數
  - 計算後請假時數
  - 驗證錯誤訊息
- 前端只顯示 preview 結果，不自行做最終計算。

### 3. 流產假新增子類型欄位

- 在 `leave_requests` 新增 nullable `miscarriage_subtype` 欄位。
- 建議枚舉值：
  - `over_3_months`
  - `between_2_and_3_months`
  - `under_2_months`
- 只有 leave type 為流產假時才必填。
- API 依子類型自動推導固定天數：
  - `over_3_months` → 28 天
  - `between_2_and_3_months` → 7 天
  - `under_2_months` → 5 天

### 4. 簽核改由 leave type 設定驅動

- 移除 `annual_leave` 免簽核硬編碼。
- `ApprovalFlowResolver` 改讀 `leave_types.needs_approval`，必要時再依 `approval_level` 決定步驟數。
- 既有資料需一併修正：特休 `needs_approval = true`。

### 5. 舊資料回補與對帳

- 需補一支 recalculation / reconciliation script：
  - 依最新規則重算既有 `leave_requests.hours`
  - 依請假單重新彙整 `leave_balances.used_days`
  - 產出修正前後差異報表供核對
- 回補完成後，再執行報表、薪資、差勤摘要複驗。

## 任務分解

### Phase 1：規格落地與資料模型

- [x] T01 更新核心規格文件，明確寫入特休需簽核、pending 即扣、流產假子類型、起訖日規則。
- [x] T02 新增 `leave_requests.miscarriage_subtype` migration 與 entity / DTO 欄位。
- [x] T03 補 leave preview API contract，定義 request / response shape。

### Phase 2：API canonical 計算

- [x] T04 建立 `LeaveCalculationService`，統一工作日、固定天數、時數與結束日推導。
- [x] T05 `LeaveRequestsService.create()` 改用 canonical 計算結果覆寫 `hours`、`endDate`、`chargeDays`。
- [x] T06 `adjustBalance()` 改為以 canonical `chargeDays` 進行 pending 扣抵與 cancel / reject 歸還。
- [x] T07 `ApprovalFlowResolver` 改讀 `needsApproval` / `approvalLevel`，移除 `annual_leave` 免簽核特例。
- [x] T08 更新 seed / migration，將特休 `needs_approval` 改為 `true`。

### Phase 3：前端表單收斂到 API preview

- [x] T09 Admin 請假表單改串 preview API，移除本地 `hours` 計算。
- [x] T10 App 請假表單改串 preview API，移除本地 `hours` 計算。
- [x] T11 Admin / App 針對流產假顯示子類型欄位，並在選定起始日後自動帶出結束日。
- [x] T12 Admin / App 對連續固定天數假別鎖定不可手改結束日；非連續假別起訖日依 preview / 工作日規則校驗。

### Phase 4：回補、統計與鉤稽

- [x] T13 撰寫回補 script，重算既有 `leave_requests.hours` 與 `leave_balances.used_days`。
- [x] T14 對帳報表：列出修正前後的請假時數、餘額差異、薪資扣款差異。
- [ ] T15 驗證 App 差勤統計、Admin 月報 / 自訂區間 / 薪資 / 年度特休頁與回補後資料一致。

2026-04-30 補記：`npm run leave:reconcile -- --year 2026` dry-run 已先收斂 legacy 日期時區偏移、非工作日邊界、重複請假單重算與 `official_leave` 誤報 missing balance；其後已完成 `--apply` 與 post-apply dry-run，`requestDiffs` / `balanceDiffs` / `payrollDiffs` / `unresolvedRequests` / `missingBalanceRows` 全為 0。T15 剩餘工作聚焦於 App / Admin 頁面數字複驗與核對紀錄整理。

### Phase 5：測試、文件與收尾

- [ ] T16 API 單元測試：工作日排除、固定天數假別、流產假子類型、pending 扣抵 / cancel / reject 歸還。
- [ ] T17 Admin / App 表單測試：preview、結束日自動帶出、特休送件改為 pending。
- [ ] T18 更新測試案例、進度文件與操作說明，保留回補與核對紀錄。

## 需求與任務鉤稽矩陣

| 需求 ID | 對應任務                     | 驗收證據                                          |
| ------- | ---------------------------- | ------------------------------------------------- |
| R1      | T03, T04, T09, T10, T16, T17 | preview API / create API 驗證非工作日起迄日被拒絕 |
| R2      | T04, T05, T13, T15, T16      | 週五到週一只計 2 個工作日、16 小時                |
| R3      | T02, T03, T04, T11, T16, T17 | 產假 / 流產假起始日必須是工作日                   |
| R4      | T03, T04, T11, T12, T17      | 連續固定天數假別自動帶出結束日                    |
| R5      | T02, T03, T11, T16, T17      | 流產假未選子類型不可送件                          |
| R6      | T03, T04, T09, T10, T15      | App / Admin 不再自行決定 hours / endDate          |
| R7      | T05, T06, T16                | pending 建單即扣額度；cancel / reject 歸還        |
| R8      | T07, T08, T17                | 特休送件後為 pending，須經簽核                    |
| R9      | T15, T18                     | 假日補卡仍可送件，且不以申請單單獨判定加班費      |
| R10     | T13, T14, T15, T18           | 餘額、月報、薪資、自訂區間與差勤查詢可對帳        |

## 驗收重點

1. `2026-05-02 ~ 2026-05-05` 的一般請假，若中間有週末 / 假日，只計工作日。
2. `2026-05-02 ~ 2026-05-05` 的一般請假，不允許把 `2026-05-03` 這類非工作日選成起始日或結束日。
3. 產假選定工作日起始日後，自動帶出 56 天後的結束日；結束日可落在週末或國定假日。
4. 流產假必須先選子類型，再由 API 帶出固定結束日。
5. 特休送出後狀態應為 `pending`，且主管可在簽核中心看見待簽核資料。
6. pending 請假建立後，餘額立即扣除；撤銷或退件後，餘額恢復。
7. 假日補卡仍可申請，且核准後寫入打卡紀錄；假日加班費仍以實際出勤結算邏輯為準。
8. 回補完成後，月報、薪資、年度特休、個人餘額與差勤查詢數字一致。

## 備註

- 本計畫以「先統一 canonical 計算，再做前端收斂與資料回補」為原則，不採前端熱修補。
- 若後續發現連續固定天數假別還有其他類型（例如公司自訂連續假），應優先擴充 leave type metadata，而不是在前端增加更多硬編碼判斷。
