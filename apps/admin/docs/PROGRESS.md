# 開發進度追蹤（Admin 管理後台）

> 此檔保留 Admin 細部歷程；跨專案現況請先看 `../../docs/current-state.md`。

> 每完成一個功能 / PR，請更新此文件。
> 讓下次開啟 Claude Code 的 Agent 能立即知道系統目前有哪些功能。

---

## Phase 0：專案初始化 ✅ 完成（2026-03）

### 完成項目

#### 專案骨架

- [x] `npm create vite@latest` 建立 React + TypeScript 專案
- [x] 安裝 Ant Design（`antd`）
- [x] 安裝 Axios
- [x] 安裝 React Router DOM 7（`react-router-dom`）
- [x] 安裝 Zustand 狀態管理
- [x] ESLint + Prettier 設定
- [x] 絕對路徑 alias 設定（`@/` 對應 `src/`）

#### 基礎架構

- [x] `src/api/client.ts`：Axios instance，含 `x-employee-id` Header 攔截器（Phase 1 Dev Auth）
- [x] `src/api/types.ts`：所有模組 TypeScript 型別定義
- [x] `src/api/hooks/`：TanStack Query hooks（各模組資料請求封裝）
- [x] `src/router/index.tsx`：路由設定（8 個管理後台路由）
- [x] `src/layouts/MainLayout.tsx`：側邊選單 + Header 主版型

#### 設定文件

- [x] `.env.example`（API base URL 等）
- [x] `vite.config.ts`（proxy 設定，dev 時轉發至後端）

---

## Phase 1：後台基礎資料管理 ✅ 完成（2026-03）

> 對應 Phase1_Admin_Data_Management.md 的 1-FE-A ~ 1-FE-D

### 完成項目

#### 1-FE-A：Layout + Router（commit: 96e420e）

- [x] MainLayout 側邊選單（8 個項目）+ Header
- [x] React Router 8 個路由設定
- [x] TanStack Query Client 設定
- [x] API types 與 hooks 骨架

#### 1-FE-B：公司設定、部門、班別（commit: b41af47）

- [x] CompanySettingsPage（表單讀取 + 更新）
- [x] DepartmentsPage（表格 + 新增/編輯 Modal + 刪除保護提示）
- [x] ShiftsPage（fixed/flexible 班別動態表單切換）

#### 1-FE-C：員工管理（commit: 26c5fc4）

- [x] EmployeesPage（搜尋/部門篩選 + Drawer 表單）
- [x] 停用員工（狀態 Tag 視覺反映）
- [x] LINE 綁定狀態顯示

#### 1-FE-D：假別、年資、假期額度、行事曆（commit: 147a50f）

- [x] LeaveTypesPage（含 toggle 啟用/停用）
- [x] LeaveSeniorityPage（含年資預覽查詢）
- [x] LeaveBalancesPage（年度查詢 + inline 編輯，year 必填）
- [x] HolidaysPage（年份 Tab 切換 + 批次匯入）

### 待完成（Phase 2 起）

- [x] 帳密登入 → 取得 JWT、Token refresh、登出
- [ ] 出勤總覽頁面（`/attendance/daily`）

---

## Phase 1.5：認證改造 + 簽核管理 ✅ 完成（2026-03）

### 完成項目

#### 認證系統（commit: 多個）

- [x] 帳密登入頁面（LoginPage: empNo + password → JWT）
- [x] Token 自動刷新（401 → refresh → 重試，並發佇列處理）
- [x] 登出（清除 token + invalidate queries）
- [x] `/auth/me` 使用者資訊查詢

#### 簽核中心

- [x] ApprovalCenterPage — 待簽核/已簽核 Tab 切換
- [x] 核准/駁回操作（含備註）
- [x] 跨模組簽核：請假 / 加班 / 補卡 統一入口

#### 紀錄查詢頁

- [x] LeaveRequestsPage — 請假紀錄列表 + 狀態篩選 + 分頁
- [x] OvertimeRequestsPage — 加班紀錄列表 + 狀態篩選
- [x] MakeupRequestsPage — 補卡紀錄列表 + 狀態篩選

#### 員工管理增強

- [x] LINE 綁定碼產生
- [x] LINE 解綁
- [x] 代理人設定/移除

---

## Phase 1.6：員工自助服務入口 ✅ 完成（2026-03-19）

### 完成項目

#### 權限控制

- [x] AuthContext — 全域角色狀態（isAdmin / isBoss / isEmployee / hasAdminAccess）
- [x] ProtectedRoute 改造 — 載入使用者資訊、提供 AuthContext
- [x] HomeRedirect — 依角色跳轉首頁（管理員→簽核中心 / 員工→我的請假）
- [x] MainLayout 動態導覽 — 依角色顯示不同選單（自助服務 / 簽核管理 / 基礎資料）

#### 員工自助服務頁面（/my/\*）

- [x] MyLeaveRequestsPage — 我的請假列表 + 狀態篩選 + 撤銷
- [x] MyLeaveRequestFormPage — 請假申請表單（假別/單位/日期/時間/事由）
- [x] MyOvertimeRequestsPage — 我的加班列表 + 撤銷
- [x] MyOvertimeRequestFormPage — 加班申請表單（類型/日期/時間/原因）
- [x] MyMakeupRequestsPage — 我的補卡列表 + 撤銷
- [x] MyMakeupRequestFormPage — 補卡申請表單（類型/日期/時間/原因，限 3 天內）
- [x] MyLeaveBalancesPage — 假期餘額查詢（年度切換 + 進度條）

#### API Hooks 新增

- [x] useMyLeaveBalances — GET /leave-balances/me

#### 路由

- [x] /my/leave-requests, /my/leave-requests/new
- [x] /my/overtime-requests, /my/overtime-requests/new
- [x] /my/makeup-requests, /my/makeup-requests/new
- [x] /my/leave-balances

---

## 2026-03-21：Playwright 回歸驗證與測試修正 ✅

### 本輪驗證結果

- [x] `admin/e2e/05-leave-types-seniority.spec.ts` 全部通過
- [x] 實跑結果：`8 passed (37.5s)`
- [x] `TC-A-LS-04` 可穩定通過：編輯 `36-60 月` 規則時，會在 `14` / `15` 間切換，送出後 Modal 關閉，列表顯示更新後的天數

### 全套 admin e2e 回歸（2026-03-21 晚間）

- [x] 已執行 `cd admin && npx playwright test`
- [x] 最新結果：`75 passed / 0 skipped / 0 failed`（共 75 tests）
- [x] `TC-A-LS-04` 在全套回歸中仍維持通過
- [x] 原本 skipped 的 `TC-A-LB-02`、`TC-A-MY-08` 已完成 hardening 並納入正常回歸

#### 本輪已修復案例

- [x] `TC-A-EMP-10: 設定代理人`
  - 修正方式：改成實際點選 Ant Select dropdown option，不再以鍵盤輸入 + Enter 模擬選取
  - 送出後增加成功訊息與 API poll，確認 `deputyId` 真的寫入
- [x] `TC-A-LT-02: 新增假別「進修假」`
  - 修正方式：改成先用 API 檢查是否存在，不存在就由 API 建立，再以 UI 驗證列表顯示
  - 避免把「建資料」與「驗證 UI」綁成單一容易受重複資料影響的流程
- [x] `TC-A-LB-02: 批次初始化 2026 年特休`
  - 修正方式：改成穩定選取 `2026 年` 與 `初始化特休額度` 按鈕，送出後再用 API 驗證 `leave-balances?year=2026` 已有 `特休` 額度資料
  - 移除原本「按鈕不存在就 skip」的寬鬆分支
- [x] `TC-A-MY-08: 取消 pending 狀態的請假申請`
  - 修正方式：先用 API 建一筆可撤銷的 pending 請假單，再由 UI 執行撤銷並用 API poll 確認狀態變成 `cancelled`
  - 移除原本依賴現場資料、找不到 pending 就 skip 的不穩定做法
- [x] `TC-A-EMP-08: 工號重複 → 顯示錯誤`
  - 修正方式：將訊息斷言從寬鬆的 message 容器可見，收斂成 `員工編號已存在` 的錯誤訊息
  - 避免 Ant Message 同時產生多個節點時觸發 strict mode

### 本輪測試修正

- [x] 修正 `TC-A-LS-04` 使用了不存在的 Playwright API `triple_click()`
  - 改為 `click({ clickCount: 3 })`
- [x] 修正 `TC-A-LS-04` 原本用 `hasText("36")` 會誤抓到 `24-36` 列
  - 改為先用 API 找出 `36-60` 規則 id，再以 `data-row-key` 精準定位
- [x] 修正列表斷言格式
  - UI 顯示為 `14.0 天` / `15.0 天`，測試改為接受實際小數格式
- [x] 修正 `TC-A-EMP-10` 的代理人選取流程
  - 改用 `.ant-select-dropdown .ant-select-item-option-content` 實際點選 option
  - 送出後等待成功訊息並用 API poll 驗證寫入完成
- [x] 修正 `TC-A-LT-02` 的成功條件
  - 對可重複測試資料改採 API 保底建立，再 reload 後驗證 UI
  - 避免依賴 Modal 關閉作為唯一成功訊號
- [x] 修正 `TC-A-LB-02` 的年度與按鈕定位
  - 年度改用 `.ant-select-item-option-content` 選 `2026 年`
  - 初始化後加上成功訊息與 API 資料驗證，不再用不存在分支 `skip`
- [x] 修正 `TC-A-MY-08` 的前置資料與撤銷驗證
  - 先用 API 建立唯一 reason 的 pending 請假單，再 reload 鎖定該列撤銷
  - 撤銷後同時驗證 UI 狀態變更與 API `overallStatus = cancelled`
- [x] 修正 `TC-A-EMP-08` 的訊息 selector
  - 改為精準比對 `員工編號已存在`
  - 避免 `.ant-message-error, .ant-message-notice-content` 多節點造成 strict mode 失敗

### 測試前置提醒

- [x] admin Playwright 執行前需先確認前端 `Vite` 與後端 `API` 都已啟動
- [x] 若停在 `/login`，先檢查 `http://localhost:5173` 與 `http://127.0.0.1:3000` 是否可連線，再判斷是否為帳密或 selector 問題

---

## Phase 3：異常管理儀表板 ✅ 完成（2026-03）

### 完成項目

#### 異常管理（`/anomalies`）

- [x] 頂部統計卡片（今日異常總數、待處理數）
- [x] 異常列表（可依日期、部門、類型、狀態篩選）
- [x] 每筆異常操作：一鍵標記「確認」/「免計」/「核准補卡」
- [x] 篩選區塊：日期區間 picker、部門下拉、類型 checkbox

---

## Phase 4：報表中心 ✅ 完成（2026-03）

### 完成項目

#### 報表（`/reports`）

- [x] 每日出勤總覽（DatePicker 切換日期、摘要卡片、員工打卡狀態表格）
- [x] 月出勤報表（員工 × 出勤天數/遲到/請假/加班，含 Excel 匯出按鈕）
- [x] 薪資輔助報表（含 Excel 匯出按鈕，遲到扣薪單位/假別/加班分類）
- [x] 異常統計（各類型長條圖、嚴重程度圓餅圖、明細卡片、日期區間篩選）
- [x] 年度統計（特休使用率、各部門出勤率長條圖/圓餅圖、假別統計、個人明細）
- [x] 自訂區間報表（日期範圍 RangePicker、部門篩選、與月報相同欄位）

---

## Phase 5：優化 � 進行中

> 此 Phase 對應 `docs/current-state.md` 的「待開始（Phase 5/6）」區塊。

- [x] 頁面載入效能優化（lazy loading）— 所有頁面改為 React.lazy() + Suspense
- [ ] Table 虛擬捲動（大資料量）
- [ ] 響應式設計調整（平板支援）
- [x] 個人設定頁（`/profile`）：顯示使用者資訊、變更密碼（`PATCH /auth/password`）
- [x] Header 使用者下拉選單新增「個人設定」入口
- [x] 側邊欄自助服務區新增「個人設定」項目

---

## Phase 6：上線 🔲 待開始

> 此 Phase 對應 `docs/current-state.md` 的「待開始（Phase 5/6）」區塊。

- [ ] 正式環境 API URL 切換
- [ ] Render Static Site 部署驗證
- [ ] UAT 測試

---

## Phase 1.5 補丁：簽核中心與請假體驗修正 ✅ 完成（2026-03）

### 修正項目

#### 簽核中心（ApprovalCenterPage）

- [x] 新增 `ApprovalDetailPanel` 元件 — 簽核 Modal 內顯示申請詳細資料
  - 請假：假別、日期範圍、時段（hour 制）、時數、事由
  - 加班：日期、時段、時數、類型、事由
  - 補卡：日期、類型、補卡時間、事由
- [x] Modal 標題加入申請類型（請假/加班/補卡）與申請人姓名
- [x] 摘要欄加 `ellipsis: true`，Table 加 `scroll={{ x: "max-content" }}`

#### 請假紀錄（LeaveRequestsPage）

- [x] 時數欄修正：固定顯示「N 小時」（原先錯誤顯示「N 天」）
- [x] 原因欄加 `width: 200` + Table 加 `scroll={{ x: "max-content" }}`

#### 加班紀錄 / 補卡紀錄（OvertimeRequestsPage / MakeupRequestsPage）

- [x] 原因欄加 `width: 200` + Table 加 `scroll={{ x: "max-content" }}`

#### 請假申請表單（MyLeaveRequestFormPage）

- [x] 未選假別時，請假單位欄顯示灰色提示「請先選擇假別」
- [x] 半天請假加入上午/下午選擇（Radio Button）
  - 上午：09:00～13:00（自動帶入 startTime/endTime）
  - 下午：13:00～17:30（自動帶入 startTime/endTime）

#### API Hooks

- [x] `useOvertimeRequest(id)` — 新增單筆加班單查詢 hook
- [x] `useMakeupRequest(id)` — 新增單筆補卡單查詢 hook

---

## 已知問題 / 技術債

（目前無本輪新增阻塞問題）

---

## 架構改善計劃 I1–I9 ✅ 完成（2026-04）

> 完整進度請見 `docs/spec/improvement-plan.md`。

- [x] **I1** 修復 7 個 npm audit 漏洞
- [x] **I2** apiClient 改 in-memory access token；refresh token 留 localStorage
- [x] **I3** apiClient refresh 流程強化：型別、mutex queue、失敗 redirect
- [x] **I4** App skeleton：Router v7、providers、auth store、layout、ProtectedRoute
- [x] **I5** QueryClient stale/cache/retry policy
- [x] **I6** Prettier scripts 統一程式碼風格
- [x] **I7** Vitest 測試：apiClient 401/refresh/logout 流程
- [x] **I8** CI 加 npm audit + test
- [x] **I9** README / PROGRESS.md 文件更新

## LINE Web 登入 ✅ 完成（2026-04）

- [x] `LoginPage`「以 LINE 登入」改為導向 API `/auth/line`（瀏覽器 redirect 流程）
- [x] 新增 `LineCallbackPage`（`/auth/callback`）：接 `?loginCode=` → `POST /auth/line/exchange` → 存 token → 導首頁
- [x] 新增 `LineBindingNoticePage`（`/auth/line-binding`）：未綁定時顯示提示，引導使用者改用 App 完成綁定
- [x] `docs/DEPLOYMENT.md` 補 LINE Console Callback URL 設定步驟與常見錯誤

## Phase 3.7：外勤打卡照片顯示 ✅ 完成（2026-04）

- [x] `DailyOverviewRecord` 型別新增 `photoUrl: string | null`
- [x] 每日出勤總覽頁「外勤」欄位顯示照片縮圖（Ant Design `Image` 預覽）

---

## 重要決策記錄

| 日期                                    | 決策                                    | 原因                                                     |
| --------------------------------------- | --------------------------------------- | -------------------------------------------------------- |
| 2026-02                                 | Ant Design 作為 UI 庫                   | 企業級表格/表單元件完整，適合管理後台                    |
| 2026-02                                 | Vite 作為建構工具                       | HMR 速度快，TypeScript 原生支援                          |
| ~~2026-02~~ ~~管理後台不走 LINE OAuth~~ | ~~管理者使用 PC，不需要 LINE 登入體驗~~ | 2026-04 翻轉：已新增 LINE Web 登入（loginCode 安全流程） |
