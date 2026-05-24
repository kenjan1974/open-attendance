# API 架構審查改善計劃

> 建立日期：2026-04-26  
> 狀態：規劃中  
> 適用範圍：`api/` 為主，凡改動 API contract、認證授權、資料模型、通知 payload 或檔案上傳流程時，必須同步確認 `../admin/` 與 `../app/` 是否需要修改。

## 一、目標

本文件承接 2026-04-26 API 全局架構審查結果，將改善工作拆成可追蹤階段，避免一次累積大量變更。每完成一個階段或小功能，需更新本文件的進度紀錄；若有程式碼修改，依各 repo 規則提交 Conventional Commits。

核心目標：

- 修正會直接造成正式環境失敗的 schema / 程式狀態不一致。
- 補強認證、授權、限流、LINE OAuth 與檔案上傳安全性。
- 收斂出勤日曆、打卡、異常偵測、報表與通知的共用規則。
- 降低大型 service 耦合度，建立可測試的領域服務邊界。
- 補齊 API、Admin、App 的跨專案相容性驗證與文件更新流程。

## 二、跨專案工作規則

| 規則                | 說明                                                                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| API contract 先盤點 | 修改 request / response / status code / error code / auth 行為前，先搜尋 `../admin/`、`../app/` 的呼叫點。                                          |
| 三端同步驗證        | API 修改完成後，至少執行 API build/test；若 contract 有變，需同步跑或手動檢查 Admin/App 對應流程。                                                  |
| 文件回寫            | 架構、規則或跨專案流程有變時，回頭檢查 `../docs/system-overview.md`、`../docs/current-state.md`、相關 `../docs/specs/*.md` 與子專案 README/CLAUDE。 |
| 小步提交            | 每完成一個可驗證階段或子任務可先 commit，避免混雜大量變更。                                                                                         |
| 進度留痕            | 每次修正後更新本文件「改善進度紀錄」與對應階段狀態。                                                                                                |

## 三、階段規劃

| 階段                    | 嚴重度   | 狀態 | 主要範圍                 | 目標                                                                                                                                |
| ----------------------- | -------- | ---- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| P0：正式環境阻斷問題    | Critical | 完成 | API / DB migration       | 已修正 DB CHECK constraint 與程式狀態值不一致，避免排程與異常寫入失敗。                                                             |
| P1：安全性補強          | High     | 完成 | API / Admin / App        | 已完成限流、LINE OAuth / 綁定碼、單據詳情授權與上傳檢查；private bucket / signed URL 移至 P3 storage module 評估實作。              |
| P2：排程與一致性        | High     | 完成 | API / DB                 | 已完成 Cron timezone、分散式鎖（cron_locks 表）、請假/加班/補卡簽核流程一致性交易；通知在交易提交後發送。                           |
| P3：架構拆分與規則收斂  | High     | 完成 | API / docs               | 已完成 StorageModule、WorkCalendarService、CompanySettingsService、AttendanceService 與 ReportsService 拆分。                       |
| P4：效能與快取          | Medium   | 完成 | API                      | 已修正報表全量假單查詢、通知 recipient/device N+1、年度假期額度逐筆查詢與 upsert，並補複合索引。                                    |
| P5：測試、CI 與依賴治理 | Critical | 完成 | API / CI                 | 已完成 P4 回歸測試、純檢查型 lint/typecheck/high audit CI、npm lockfile 統一、ESLint warning 收斂與 audit 例外評估。                |
| P6：跨專案收尾          | Medium   | 完成 | API / Admin / App / docs | 已完成 Admin/App contract 驗證；Admin LINE Web 登入串接；docs/system-overview.md、current-state.md、各子專案 PROGRESS.md 同步更新。 |

## 四、各階段詳細工作

### P0：正式環境阻斷問題

| 任務                                                                                                       | 影響專案 | 驗收條件                                                              |
| ---------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------- |
| 修正 `attendance.status` CHECK constraint，允許程式實際使用的狀態值。                                      | API      | `processEndOfDay()` 寫入 `missing_clock_out` 不會違反 DB constraint。 |
| 修正 `anomaly_records.anomaly_type` CHECK constraint，納入 `overtime`、`missing_attendance` 等程式實際值。 | API      | 即時加班異常與批次缺勤異常可正常落庫。                                |
| 建立集中狀態常數或 enum，避免 migration、entity、DTO、service 各自定義。                                   | API      | 搜尋狀態值時可找到單一來源；新增狀態需同步 migration 與測試。         |
| 補 migration / service 測試。                                                                              | API      | 至少涵蓋 end-of-day 缺下班卡與 anomaly type 寫入。                    |

建議 commit：

- `fix(api): 修正出勤與異常狀態約束`
- `test(api): 補齊排程與異常狀態測試`

### P1：安全性補強

| 任務                                                                             | 影響專案          | 驗收條件                                                         |
| -------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------- |
| 註冊 `ThrottlerGuard`，並針對 login、refresh、LINE bind、upload 設定更嚴格限流。 | API               | 整合測試或手動驗證超過限流會回 429。                             |
| LINE OAuth state 驗證，禁止 token 透過 URL query 傳遞。                          | API / Admin / App | Admin/App 登入與綁定流程仍可用；瀏覽器網址不出現 refresh token。 |
| LINE 綁定碼加入錯誤次數、鎖定或提高碼熵，並考慮雜湊儲存。                        | API / Admin / App | 暴力嘗試有鎖定機制；Admin 產碼與 App 綁定流程同步更新。          |
| 請假/加班/補卡單筆查詢加入 ownership / approver / admin 權限檢查。               | API / Admin / App | 一般員工不能讀取他人申請詳情；簽核人與管理角色仍可讀。           |
| 檔案上傳驗 magic bytes、改 UUID 檔名、評估 private bucket + signed URL。         | API / Admin / App | 附件與外勤照片流程可用，URL 權限符合預期。                       |

建議 commit：

- `fix(api): 啟用全域限流守衛`
- `fix(auth): 強化 LINE OAuth 與綁定碼流程`
- `fix(api): 補齊申請單詳情授權檢查`

### P2：排程與一致性

| 任務                                                                        | 影響專案 | 驗收條件                                        |
| --------------------------------------------------------------------------- | -------- | ----------------------------------------------- |
| Cron 加上 `Asia/Taipei` timezone 或設定化 timezone。                        | API      | 08:30、18:00、23:30 依台灣時間執行。            |
| 排程加分散式鎖或單實例 leader 機制。                                        | API / DB | 多 instance 不會重複 append remark 或重複通知。 |
| 請假送出、扣假、通知；補卡核准、寫 attendance；簽核狀態更新改為一致性交易。 | API      | 中途失敗不會留下單據與餘額/出勤不同步。         |
| 通知改 transaction 後 outbox 或可重試 worker。                              | API      | DB 交易成功後才送通知；通知失敗可重試且可追蹤。 |

建議 commit：

- `fix(api): 指定排程時區並避免重複執行`
- `refactor(api): 將單據狀態更新包入交易`

### P3：架構拆分與規則收斂

| 任務                                                                | 影響專案          | 驗收條件                                     |
| ------------------------------------------------------------------- | ----------------- | -------------------------------------------- |
| 抽 `WorkCalendarService`，統一工作日、假日、補班日、日期分類。      | API / docs        | 出勤、異常、報表使用同一服務，不再各自判斷。 |
| 抽 `SettingsService`，公司設定短 TTL cache，設定更新時失效。        | API               | 打卡、GPS、異常偵測不再每次重複查同一設定。  |
| 拆 `AttendanceService`：打卡、查詢、位置驗證、結算、通知分離。      | API               | 各 service 職責清楚，單元測試可獨立 mock。   |
| 拆 `ReportsService`：報表 read model、薪資計算、Excel writer 分離。 | API               | 報表邏輯可測，Excel 匯出不混入查詢細節。     |
| `SupabaseStorageService` 移至獨立 storage module。                  | API / Admin / App | 請假附件與外勤照片共用 storage 抽象。        |

建議 commit：

- `refactor(api): 抽出工作日曆服務`
- `refactor(api): 拆分出勤服務職責`
- `refactor(api): 拆分報表查詢與匯出`

### P4：效能與快取

| 任務                                                                | 影響專案 | 驗收條件                                               |
| ------------------------------------------------------------------- | -------- | ------------------------------------------------------ |
| 報表假單查詢將日期 overlap 條件推進 SQL。                           | API      | 不再撈全量 approved leave 後記憶體過濾。               |
| 建立必要複合索引：日期區間、employee/status/date、approver/status。 | API / DB | 查詢計畫可使用索引，月報與簽核列表資料量增加仍可接受。 |
| 通知批次查 recipient / device，限制併發並補 retry_count。           | API      | 排程大量通知不會 N+1 串行阻塞。                        |
| 年度假期額度初始化批次化，年資規則一次載入。                        | API      | 初始化不會逐員工逐規則查詢。                           |

建議 commit：

- `perf(api): 優化報表日期區間查詢`
- `perf(api): 批次化通知與假期額度處理`

### P5：測試、CI 與依賴治理

| 任務                                                                           | 影響專案 | 驗收條件                                          |
| ------------------------------------------------------------------------------ | -------- | ------------------------------------------------- |
| 修正 critical/high audit findings，建立定期 audit 流程。                       | API      | `npm audit` 無 critical/high，或有明確例外紀錄。  |
| 統一套件管理策略，避免 `pnpm-lock.yaml` 與 `package-lock.json` 長期分歧。      | API / CI | README、CI 與實際 lockfile 一致。                 |
| 新增 `lint:check` 與 `typecheck`，避免 CI 使用會改檔的 `lint --fix`。          | API / CI | CI 可純檢查，不修改工作樹。                       |
| 逐步啟用完整 strict 或記錄例外清單。                                           | API      | `tsconfig` strict 策略明確，可逐階段收斂。        |
| 補測試覆蓋：auth、approval、requests、reports、cron、migration-critical path。 | API      | 覆蓋率門檻逐步提高；關鍵路徑有 regression tests。 |

建議 commit：

- `chore(api): 更新高風險依賴`
- `chore(api): 新增純檢查型 lint 與 typecheck`
- `test(api): 補齊核心流程回歸測試`

### P6：跨專案收尾

| 任務                                                                      | 影響專案          | 驗收條件                                                 |
| ------------------------------------------------------------------------- | ----------------- | -------------------------------------------------------- |
| 盤點 Admin API client 是否受 response/error/status 變更影響。             | Admin             | 管理端登入、員工、打卡查詢、申請單、簽核、報表流程可用。 |
| 盤點 App API client 是否受 auth/upload/attendance/notification 變更影響。 | App               | App 登入、LINE 綁定、打卡、月曆、申請單、通知流程可用。  |
| 更新 `../docs/system-overview.md` 與 `../docs/current-state.md`。         | docs              | 架構調整、未完成項目與已完成項目一致。                   |
| 更新相關子專案 README / CLAUDE / PROGRESS。                               | API / Admin / App | 下一位接手者能從文件知道目前架構與修復進度。             |

建議 commit：

- `docs: 更新架構改善進度與跨專案狀態`
- `fix(admin): 同步 API 契約變更`
- `fix(app): 同步 API 契約變更`

## 五、每次修正前的檢查清單

| 檢查項                | 必做條件                                                     |
| --------------------- | ------------------------------------------------------------ |
| API contract 是否變更 | 若是，搜尋 `../admin/`、`../app/` 呼叫點並記錄影響。         |
| DB schema 是否變更    | 若是，新增 migration，不使用 `synchronize`。                 |
| 認證/授權是否變更     | 若是，補對應正反向測試與手動驗證步驟。                       |
| 回應格式是否變更      | 若是，確認仍符合 `{ success, data, meta? }` 包裝規則。       |
| 文件是否需更新        | 若改架構、規則、部署、環境變數、跨專案流程，需同步更新文件。 |

## 六、改善進度紀錄

| 日期       | 階段 | 狀態   | repo  | commit  | 紀錄                                                                                                                                                                                                                                                                                                                                                                                |
| ---------- | ---- | ------ | ----- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-04-26 | Plan | 完成   | api   | 待提交  | 建立 API 專案內改善計劃，定義 P0-P6 與跨專案檢查規則。                                                                                                                                                                                                                                                                                                                              |
| 2026-04-26 | P0   | 完成   | api   | 本提交  | 新增集中狀態常數，修正 attendance / anomaly_records CHECK constraint，補每日結算、即時加班異常、批次缺勤異常與 migration 回歸測試。                                                                                                                                                                                                                                                 |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | 註冊全域 ThrottlerGuard，並針對 login、refresh、LINE mobile / bind / binding-code 與上傳 endpoints 加上較嚴格限流與 metadata 測試。                                                                                                                                                                                                                                                 |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | 請假、加班、補卡單筆詳情加入申請人 / 簽核人 / 管理角色讀取權限檢查；已確認 App 簽核詳情呼叫點仍由簽核人權限涵蓋。                                                                                                                                                                                                                                                                   |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | 請假附件與外勤照片上傳改用 magic bytes 驗證 JPEG / PNG / WebP，並使用 UUID 檔名避免原始檔名外洩；private bucket / signed URL 留待 storage module 收斂時評估。                                                                                                                                                                                                                       |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | LINE 綁定碼新增 failed_attempts / locked_until 欄位，錯誤達 5 次鎖定 15 分鐘，產生新碼時停用同員工舊碼；App 綁定 request/response 不變。                                                                                                                                                                                                                                            |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | LINE Web OAuth callback 加入 state cookie 驗證，改以一次性 loginCode + POST /auth/line/exchange 換 JWT，避免 access/refresh token 出現在 URL query。                                                                                                                                                                                                                                |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | LINE 綁定碼停止明碼落庫，新增 code_hash 並以 SHA-256 hash 驗證；Admin 產碼與 App 綁定 request/response 不變。                                                                                                                                                                                                                                                                       |
| 2026-04-26 | P1   | 完成   | api   | 本提交  | private bucket / signed URL 已評估：為避免破壞目前 App 圖片顯示與附件 URL 生命週期，實作移至 P3 storage module 收斂時處理。                                                                                                                                                                                                                                                         |
| 2026-04-26 | P2   | 完成   | api   | 4cd46c1 | 所有 Cron (@Cron decorator) 加上 `timeZone: 'Asia/Taipei'`，確保 08:30、18:00、23:30 依台灣時間執行。                                                                                                                                                                                                                                                                               |
| 2026-04-26 | P2   | 完成   | api   | e6ab83d | 新增 `cron_locks` 表（migration 38000）與 `CronLockService`，三個排程 job 以 DB 行級鎖防多實例重複執行，鎖含 TTL 自動清除。                                                                                                                                                                                                                                                         |
| 2026-04-26 | P2   | 完成   | api   | fffff91 | 請假 create/cancel/reject 包入單一交易（save + adjustBalance 原子），補卡 create/approve 包入單一交易（save + attendance 寫入原子）；通知在交易提交後發送。                                                                                                                                                                                                                         |
| 2026-04-26 | P2   | 完成   | api   | 9e36dcb | 加班 approve/reject 包入交易，通知在交易提交後發送；三種單保持一致實作模式。                                                                                                                                                                                                                                                                                                        |
| 2026-04-26 | P3   | 完成   | api   | 58eadc3 | 將 `SupabaseStorageService` 由 attendance/ 搬至獨立 `StorageModule`；attendance、leaves 改 import StorageModule，照片 / 附件上傳行為不變。                                                                                                                                                                                                                                          |
| 2026-04-26 | P3   | 完成   | api   | 2b52033 | 抽出 `WorkCalendarService` + `CalendarModule`；attendance.service / reports.service 不再各自查 Holiday，工作日 / 假日 / 補班日邏輯統一收斂並補單元測試。                                                                                                                                                                                                                            |
| 2026-04-26 | P3   | 完成   | api   | 8e18684 | 抽出 `CompanySettingsService`（5 分鐘 TTL cache + 寫入時自動 invalidate）；attendance / anomaly-detection / company 三處改用此 service，減少打卡時重複查 DB。                                                                                                                                                                                                                       |
| 2026-04-27 | P3   | 完成   | api   | 044a933 | 拆分 `ReportsService`：依職責切為 `ReportQueryService` / `PayrollCalculationService` / `ExcelExportService`，純函式抽至 `utils/report-helpers.util.ts`；`ReportsService` 保留為薄 facade，controller 與既有測試 API 不變。                                                                                                                                                          |
| 2026-04-27 | P4   | 完成   | api   | 860eb21 | 報表假單查詢改用 SQL 日期 overlap 條件；通知改批次查 recipient / FCM device 並限制併發；年度假期額度改一次載入年資規則並批次 upsert；補效能索引與回歸測試。                                                                                                                                                                                                                         |
| 2026-04-27 | P5   | 進行中 | api   | 1c58a1d | 新增 `lint:check` / `lint:fix` / `typecheck` / `audit:high`，CI 加入純檢查流程；統一 npm lockfile 並移除 `pnpm-lock.yaml`；清除 high / critical audit findings。                                                                                                                                                                                                                    |
| 2026-04-27 | P5   | 完成   | api   | 3beb234 | 收斂既有 ESLint warnings 至 0；production 規則恢復 error，測試檔僅針對 Jest mock / matcher 常見 unsafe 規則保留 override。                                                                                                                                                                                                                                                          |
| 2026-04-27 | P5   | 完成   | api   | 3508768 | 移除未使用 `@nestjs/bull` / `bull` 與 deprecated `@types/exceljs`，`brace-expansion` 升至安全版本；剩 12 個 low/moderate transitive findings，因 `--force` 會破壞性降級而保留追蹤。                                                                                                                                                                                                 |
| 2026-04-27 | P3   | 完成   | api   | 本提交  | 拆分 `AttendanceService`：依職責切為 `AttendanceClockService` / `AttendanceQueryService` / `AttendanceLocationService` / `AttendanceSettlementService`，純函式抽至 `utils/attendance-time.util.ts`；移除死碼 `validateWifiSsid`。Controller / cron 改注入新 service，App `/attendance/{today,monthly,clock-in,clock-out,upload-photo}` 路由與回應契約不變，admin/app 無需同步調整。 |
| 2026-04-28 | P6   | 完成   | api   | b9641ba | 修正 auth.service.ts `line-bindng` typo。                                                                                                                                                                                                                                                                                                                                           |
| 2026-04-28 | P6   | 完成   | admin | a5c48fc | 新增 LINE Web 登入 callback 流程（LineCallbackPage / LineBindingNoticePage）；DEPLOYMENT.md 補 LINE Console 設定步驟。                                                                                                                                                                                                                                                              |
| 2026-04-28 | P6   | 完成   | docs  | —       | Admin/App contract 驗證完成（無需額外修正）；docs/system-overview.md、current-state.md、api/docs/PROGRESS.md、admin/docs/PROGRESS.md 同步更新。                                                                                                                                                                                                                                     |

## 七、目前已知風險摘要

| 風險                                                                | 嚴重度   | 對應階段 |
| ------------------------------------------------------------------- | -------- | -------- |
| `attendance.status` / `anomaly_type` DB constraint 與程式值不一致   | Critical | P0 ✅    |
| 依賴仍有 low/moderate transitive findings，需等待上游修補或另案替換 | Low      | P5 ✅    |
| Cron 未指定時區且缺多實例去重                                       | High     | P2 ✅    |
| 請假/補卡等跨資料變更未包一致性交易                                 | High     | P2 ✅    |
| `AttendanceService` / `ReportsService` 職責過大                     | High     | P3 ✅    |
| 報表與通知存在全量查詢或 N+1 風險                                   | Medium   | P4 ✅    |
| 測試覆蓋率過低，關鍵流程缺 regression tests                         | Medium   | P5 ✅    |
