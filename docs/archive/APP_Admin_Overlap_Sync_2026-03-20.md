# APP 與 Admin 重疊功能同步計劃

最後更新：2026-03-20

## 背景

本次 Admin Playwright 補測與整合測試補強後，確認 APP 與 Admin 共用同一批申請單 API 與部分相同商業規則。重新比對後，APP 端至少有兩類需要同步修正的問題：

1. 申請單查詢 API 的回應格式相容性不足。
2. 請假 / 加班 / 補卡表單的日期限制使用裝置本地日期，未與 server date 對齊。

## 調整範圍

### 功能 1：申請單查詢回應相容

- 目標：讓 APP 可同時處理陣列回應與分頁物件 `{ data, meta }`。
- 影響檔案：
  - `lib/features/requests/requests_api.dart`
  - 依需要補充共用解析 helper
- 驗證：
  - 靜態檢查無錯誤
  - 申請單列表與詳情頁仍可透過 provider 正常讀取資料
- Commit 策略：完成後立即單獨 commit

### 功能 2：表單日期規則改用 server date

- 目標：讓 APP 與 backend / Admin 驗證規則一致，避免裝置時間偏差造成錯誤選擇。
- 規則：
  - 請假：不可選過去日期
  - 加班：只能選未來日期
  - 補卡：只允許 `today .. 3 days ago`
- 影響檔案：
  - `lib/features/requests/presentation/leave_request_form_screen.dart`
  - `lib/features/requests/presentation/overtime_request_form_screen.dart`
  - `lib/features/requests/presentation/makeup_request_form_screen.dart`
  - 若需要，新增共用 server date provider / helper
- 驗證：
  - 靜態檢查無錯誤
  - 日期選擇器限制與提示文字一致
- Commit 策略：完成後立即單獨 commit

## 實作步驟

1. 先修正 requests API 解析，消除列表/詳情共用資料源的格式風險。
2. 再建立 server date 來源，將三個表單的日期上下限統一改為以 server date 為準。
3. 每完成一個功能：更新本檔進度、執行檢查、立即 commit。

## 進度紀錄

- [x] 功能 1：申請單查詢回應相容
  - 已完成 `requests_api.dart` 的列表回應正規化，支援陣列與 `{ data, meta }` 分頁物件兩種格式。
- [x] 功能 2：表單日期規則改用 server date
  - 已完成請假 / 加班 / 補卡三個表單的日期選擇與送出前驗證同步，改以 `/attendance/today` 的 server date 為準。
- [x] 完成最終驗證與紀錄整理
  - `get_errors`：本次修改檔案無錯誤。
  - `flutter analyze lib/features/requests lib/features/clock_in/attendance_api.dart`：無 error / warning，僅剩既有 info 級建議（null-aware elements）。
