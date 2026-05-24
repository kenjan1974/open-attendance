# APP Web / Mobile 測試分流清單

產生日期：2026-03-20
參考來源：

- `docs/test/APP_Test_Cases.md`
- `app/docs/Flutter_APP_Development.md`
- `app/lib/router/app_router.dart`
- `app/lib/features/**`

## 原則

- `Web 可自動化`：以 Flutter Web + Playwright 驗證 UI、路由、表單、列表、查詢與一般 API 流程。
- `必須 mobile 驗證`：涉及真實裝置能力、原生 SDK、權限、背景行為、推播、Wi-Fi、GPS、相機、LINE App。
- `可雙軌`：Web 可先做主要流程回歸，但最終仍需 mobile smoke / 實機覆核。

## 一、登入模組

### LoginScreen `/login`

- Web 可自動化：
  - 帳密登入成功
  - 帳密錯誤提示
  - 空白欄位驗證
  - 密碼顯示/隱藏
  - 載入中按鈕狀態
- 必須 mobile 驗證：
  - 無
- 備註：
  - LINE 登入按鈕本身可驗證存在與 disabled/loading 狀態，但不將 LINE OAuth 成功流程納入 web 自動化。

### LineBindScreen `/line-bind`

- Web 可自動化：
  - 員工編號 / 驗證碼必填與格式驗證
  - tempToken 存在時完成綁定頁提交流程
  - 綁定成功後跳轉 `/home`
- 必須 mobile 驗證：
  - LINE login 後回跳 APP 並導到綁定頁
- 備註：
  - Web 可測「綁定頁表單」，不可把它當成 LINE mobile login 的替代驗證。

### Auth / Token 流程

- Web 可自動化：
  - Access token 過期後 API 觸發 refresh
  - 登出後回登入頁
- 必須 mobile 驗證：
  - Secure storage 在原生平台的持久化與 app 重啟行為

## 二、打卡模組

### CheckinScreen `/home`

- Web 可自動化：
  - 頁面基本載入
  - 下拉重新整理
  - 純 UI 錯誤訊息顯示
  - 確認對話框取消流程
- 必須 mobile 驗證：
  - GPS 圍欄判定
  - Wi-Fi SSID 判定
  - 外勤打卡
  - 相機拍照
  - 位置權限 / Wi-Fi 權限 / 前往設定
  - 真實上下班打卡與裝置狀態互動
- 備註：
  - 雖然 Flutter Web 可編譯，但此頁主要價值仍在 mobile 驗證。

## 三、申請單模組

### RequestsScreen `/requests`

- Web 可自動化：
  - 三個 tab 顯示與切換
  - 請假 / 加班 / 補卡列表載入
  - 空狀態 / 錯誤狀態 / 下拉重整
  - FAB 導航至對應新增頁
- 必須 mobile 驗證：
  - 無

### LeaveRequestFormScreen `/requests/leave/new`

- Web 可自動化：
  - 假別載入與切換
  - 單位切換
  - 日期範圍選擇
  - 小時假時間欄位驗證
  - 時數計算顯示
  - 送出成功後回列表
  - 錯誤提示顯示
- 必須 mobile 驗證：
  - 若未來加入附件拍照上傳，該附件流程需 mobile 驗證

### OvertimeRequestFormScreen `/requests/overtime/new`

- Web 可自動化：
  - 類型切換
  - 日期限制
  - 起訖時間輸入
  - 時數自動計算
  - 送出成功 / 錯誤提示
- 必須 mobile 驗證：
  - 無

### MakeupRequestFormScreen `/requests/makeup/new`

- Web 可自動化：
  - 類型切換
  - 日期限制 `today..3 days ago`
  - 從 query params 帶入日期與類型
  - 時間輸入與送出
- 必須 mobile 驗證：
  - 無

### RequestDetailScreen `/requests/:type/:id`

- Web 可自動化：
  - 詳情欄位顯示
  - 簽核進度顯示
  - pending 狀態可撤銷
  - approved/rejected/cancelled 狀態下按鈕顯示正確
- 必須 mobile 驗證：
  - 無

### LeaveBalanceCard `/requests` 請假 tab 內

- Web 可自動化：
  - 年份切換
  - 假別餘額與進度條顯示
- 必須 mobile 驗證：
  - 無

## 四、出勤紀錄模組

### AttendanceCalendarScreen `/calendar`

- Web 可自動化：
  - 當月月曆載入
  - 點選日期顯示詳情
  - 翻月瀏覽
  - 異常標記與快速補卡入口顯示
  - 快速補卡導頁與 query params 帶入
- 必須 mobile 驗證：
  - 異常來源若依賴真實打卡裝置行為，最終需搭配 mobile 驗證資料正確性

### MonthlyReportScreen `/calendar/report`

- Web 可自動化：
  - 月份切換
  - 統計卡顯示
  - 異常明細顯示
  - 每日明細列表顯示
- 必須 mobile 驗證：
  - 無

## 五、通知模組

### NotificationsScreen `/notifications`

- Web 可自動化：
  - 通知列表載入
  - 未讀樣式
  - 點擊後標記已讀
  - 導向對應申請單詳情
  - 全部已讀
  - 下拉重整
- 必須 mobile 驗證：
  - 前景 local notification
  - 背景系統推播
  - 點通知喚起 APP 的 OS 層行為

## 六、個人頁模組

### ProfileScreen `/profile`

- Web 可自動化：
  - 個人資訊顯示
  - 角色 chip 顯示
  - 快捷入口導頁
  - 登出流程
  - LINE 綁定按鈕存在與導向綁定頁前置流程
- 必須 mobile 驗證：
  - 透過 LINE App 完成綁定前置登入流程

## 七、跨模組流程建議拆分

- Web 可自動化：
  - 帳密登入 -> 申請單列表 -> 建立申請 -> 查看詳情 -> 撤銷
  - 月曆異常日 -> 快速補卡頁帶參數
  - 通知列表 -> 點擊 -> 導向申請詳情
- 必須 mobile 驗證：
  - 打卡 -> 月曆異常 -> 補卡 -> 打卡修復 的真實裝置鏈路
  - LINE 登入 / 綁定完整鏈路
  - 推播抵達與通知點擊回跳

## 結論

- 第一批適合納入 Flutter Web + Playwright 的模組：登入、申請單、出勤月曆、月報表、通知中心、個人頁。
- 第一批不納入 web 自動化主軸的模組：打卡裝置能力、LINE OAuth 真實流程、推播/本地通知、Wi-Fi/GPS/相機。
