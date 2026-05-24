# Attendance API

API 專案只保留後端特定規則與入口；跨專案現況請先看根目錄文件。

## 先看這些

- `../docs/README.md`
- `../docs/system-overview.md`
- `../docs/current-state.md`
- `../docs/specs/attendance-rules.md`
- `api/docs/PROGRESS.md`

## API 專案規則

- 打卡、遲到、早退、加班、隔夜與下午半天班規則，以 `docs/specs/attendance-rules.md` 為準。
- TypeORM 一律維持 `synchronize: false`，Schema 變更走 migration。
- 路由統一在 `api/v1` 前綴下。
- 成功回應由 `ResponseInterceptor` 包裝為 `{ success, data }`。

## 目前要注意的現況

- `src/app.module.ts` 已掛載 auth、attendance、approval、notifications、reports、anomaly 與各基礎資料模組。
- `src/auth/auth.controller.ts` 已有變更密碼、解除 LINE 綁定、裝置註冊等端點。
- `src/attendance/` 目前實作 Wi-Fi 必要條件、外勤照片、隔夜打卡與 23:30 缺卡排程。
- `src/reports/` 已有 daily/monthly/payroll/annual/custom-range 與 Excel 匯出。
- 老闆（`role=99`）與免打卡員工（`employees.no_clock_required=true`）皆透過 `isClockExempt()`（定義於 `src/attendance/anomaly-detection.service.ts`）統一豁免：不跑即時/批次異常偵測、不發上班打卡提醒；報表列出但欄位歸 0、標示「免打卡員工」。
