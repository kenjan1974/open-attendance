# Playwright 測試踩坑紀錄

最後更新：2026-03-21

## 適用範圍

- `admin/`：React + Ant Design
- `app/`：Flutter Web + Playwright

## 開始測試前先確認

- API 與測試所需 seed 帳號可登入
- 若是 `app/`，`web/flutter_bootstrap.js` 仍保留 `{{flutter_js}}` 與 `{{flutter_build_config}}` 原樣佔位符
- 若是 `app/`，以 Playwright 啟動 `flutter build web` + 靜態 server，不要手動改 bootstrap 模板格式
- 若是 `admin/`，需要代理簽核或補卡簽核時，先確認 `isTopManager`、`deputyId`、請假狀態等資料前置條件

## admin 專案經驗

### 1. Ant Design Select 不要優先用 role option

- 現象：`getByRole('option')` 常抓不到 Ant Design v6 下拉選項，導致測試偶發失敗
- 穩定作法：改用 `.ant-select-item-option-content` 搭配文字定位
- 適用情境：部門主管、假別、狀態篩選、代理人等 Select 類欄位

### 2. 不要假設 UI 一定有可測資料

- 現象：補卡、簽核、代理簽核等流程高度依賴資料狀態，單靠 UI 容易踩到空資料或不可操作狀態
- 穩定作法：先用 API 建立或校正前置條件，再進 UI 驗證
- 已驗證有效的前置條件：
  - `BOSS001` 需可作為最高主管
  - 代理簽核清單需要 approver 的 `deputyId` 指向目前使用者，且 approver 當天在核准請假中
  - 補卡測試日期需以 `/attendance/today` 為基準再回推可用日期

### 3. 補卡可用日期不要硬編本地日期

- 現象：補卡規則只允許 `today .. 3 days ago`，而且還要排除已有待審/已准補卡與已有上下班資料的日期
- 穩定作法：先讀 server date，再查月出勤與現有補卡單，從可用槽位中挑日期

### 4. admin Playwright 沒有自動 webServer 時，要先確認前後端都已啟動

- 現象：直接跑 `admin/e2e` focused test 時，若 `http://localhost:5173` 或 `http://127.0.0.1:3000` 沒有服務，Playwright 會先卡在 `/login`，很容易誤判成帳密或 selector 問題
- 穩定作法：
  - 先啟動 admin Vite
  - 再確認 API `:3000` 已可用
  - 然後才跑 focused test

### 5. Playwright Locator 沒有 `triple_click()`，要用 `click({ clickCount: 3 })` 或全選快捷鍵

- 現象：把其他框架或舊 helper 心智模型帶進來，容易直接寫出不存在的 API，測試會在互動前就報 `is not a function`
- 穩定作法：
  - 文字 / 數字輸入框若要整段覆蓋，改用 `locator.click({ clickCount: 3 })`
  - 或 `Meta+A` / `Control+A` 後再 `fill()`

### 6. admin 表格若數值重複，不要只用 `hasText("36")` 這種寬鬆條件抓 row

- 現象：年資規則表同時存在 `24-36` 與 `36-60`，用 `hasText("36")` 會匹配到多列，導致斷言讀到錯 row
- 穩定作法：
  - 若後端已提供 id，先用 API 找到目標資料，再用 `data-row-key` 精準定位
  - 同時注意 UI 顯示可能是 `14.0 天` / `15.0 天`，不要硬寫成整數字串

## app 專案經驗

### 1. Flutter Web automation 以 semantics tree 為主，不要照一般 DOM 心智模型寫

- 現象：Flutter Web 的實際 DOM 對 Playwright 不友善，直接用 CSS 結構很脆弱
- 穩定作法：優先使用 `getByRole()`、`getByText()`、accessible name；必要時先把 semantics 啟用

### 2. `flt-semantics-placeholder` 要用 Playwright locator 點擊，不要用 `evaluate()`

- 現象：直接用 DOM `evaluate()` 觸發 semantics，重複進登入頁時容易卡住或 timeout
- 穩定作法：
  - 先點 viewport 中央
  - 再對 `flt-semantics-placeholder` 做 `locator.click({ force: true })`
  - 等待 placeholder `detached` 或 `hidden`

### 3. `web/flutter_bootstrap.js` 佔位符格式非常脆弱

- 現象：只要把 `{{flutter_js}}` 或 `{{flutter_build_config}}` 插入空白，`flutter build web` 仍可能成功，但 app 啟動會是一片空白
- 穩定作法：保留 Flutter 原始模板佔位符字面值，不要格式化、不加空白

### 3.1 E2E 用的 Flutter Web build 不能少 `--dart-define`

- 現象：若只執行一般 `flutter build web`，會失去 E2E 專用 semantics，或退回錯誤的 API 預設位址，導致 Playwright 卡在 `Enable accessibility` 或登入失敗
- 穩定作法：至少帶上：
  - `--dart-define=E2E_TEST=true`
  - `--dart-define=API_URL=http://127.0.0.1:3000/api/v1`

### 4. Material date/time picker 要用文字輸入模式比較穩

- 已驗證穩定的 selector 與輸入方式：
  - 日期：`Switch to input` -> `textbox "Enter Date"`，格式用 `M/D/YYYY`
  - 日期區間：`textbox "Start Date"` / `textbox "End Date"`，其中 `End Date` 需用實際鍵入事件
  - 時間：`Switch to text input mode` -> `textbox "Hour"` / `textbox "Minute"`
  - `18:00` 在 12 小時制需輸入 `06` 並切到 `PM`

### 5. 日期規則一律以 server date 思考

- 請假：不可早於 `/attendance/today`
- 加班：只能選未來日期
- 補卡：只允許 `today .. 3 days ago`
- 結論：測試資料與日期期待都不要直接綁本地機器日期

### 6. 先做穩定 smoke path，再補複雜分支

- 已驗證穩定案例：
  - 登入成功 / 失敗
  - 申請單 tab 切換
  - 個人頁導航與登出
  - 補卡 query params 與日期限制
  - 加班 `09:00` 到 `18:00` 自動計算 `9 小時`
  - 請假 `事假 -> 整天 -> 同日起訖日 -> 送出申請`
- 建議順序：先做整天或預設值穩定的流程，再擴充半天、小時、附件、撤銷、跨頁資料驗證

### 7. Flutter App model 要防 backend numeric string

- 現象：API 可能回傳 `"30.0"`、`"1.0"` 這類 numeric string，若 model 直接用 `as int?` 或 `as num?`，頁面會在載入時直接失敗
- 已踩到的實例：`LeaveType.maxDays`、`LeaveType.minUnitValue`
- 穩定作法：在 model factory 對數值欄位做容錯解析，再進行 UI 測試

## 共同策略

- 先驗證最小可重複路徑，不要一開始就把 UI、API、跨角色流程全部揉進一個測試
- 當 selector 不確定時，優先讓測試失敗一次，讀 Playwright 的 accessible-name 錯誤訊息與快照，再修 selector
- 共用 helper 若調整過，務必補跑受影響的 focused suite 與 full suite，避免把新 flaky 帶進基線
