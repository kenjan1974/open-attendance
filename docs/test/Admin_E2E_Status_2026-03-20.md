# Admin E2E 狀態摘要

更新日期：2026-03-20

## 1. 本次 E2E 修正摘要

本次主要修正集中在 Playwright 穩定性與測試資料相依問題。

### 1.1 選擇器與 UI 互動修正

- Ant Design `Select` 在此專案中不穩定使用 `getByRole('option')`，改為 `.ant-select-item-option-content`。
- 員工自助入口「我的假期額度」實際 UI 文案為「假期餘額」，頁面標題為「{year} 年假期餘額」，測試已同步實際畫面。
- DatePicker / RangePicker 改用展開面板後直接點擊 `td[title="YYYY-MM-DD"]`，避免鍵盤輸入無法正確更新 antd Form 狀態。
- TimePicker 改以 `click + fill + Tab` 提交欄位值，避免 `Enter` 觸發提早送出。
- 簽核中心待辦列表後端已補上代理人可見性判定，當原簽核人今日為已核准請假且設有代理人時，代理人可正確看到待簽核項目。

### 1.2 後端資料與測試前置修正

- 補上 `BOSS001.isTopManager = true` 的前置保證，避免補卡與其他簽核流程因無法建立簽核鏈而失敗。
- `TC-A-MY-15` 補卡測試不再依賴固定日期，改由 API 依伺服器日期挑選今天到 3 天前的可用補卡槽位。
- 補卡測試新增候選槽位重試策略，避免因既有 pending / approved 資料或 attendance 狀態導致單一日期無法送出。
- 年資特休規則測試避免用 `getByText('240')` 造成 strict mode 衝突，改為鎖定表格列。
- 新增跨模組整合測試前置：特休額度基線重設、代理簽核前置請假、補班日與公司假日同日覆寫判定。

### 1.3 已處理的規格檔

- `admin/e2e/05-leave-types-seniority.spec.ts`
- `admin/e2e/08-my-portal.spec.ts`
- `admin/e2e/09-records.spec.ts`
- `admin/e2e/10-approvals.spec.ts`
- `admin/e2e/11-integration.spec.ts`

### 1.4 已清理項目

- 已刪除暫時除錯檔：`admin/e2e/debug.spec.ts`
- 已刪除暫時除錯檔：`admin/e2e/debug2.spec.ts`

## 2. HTML Report

### 2.1 報告位置

- HTML report: `admin/playwright-report/index.html`

### 2.2 目前 suite 狀態

- 目前 `admin/e2e/*.spec.ts` 共 62 個 Playwright tests。
- Suite 內有 2 個條件式 skip 分支：
  - `07-leave-balances.spec.ts`：沒有批次初始化按鈕時跳過
  - `08-my-portal.spec.ts`：沒有 pending 請假可撤銷時跳過
- 本次已重新執行 `08-my-portal.spec.ts`、`10-approvals.spec.ts`、`11-integration.spec.ts`，均通過。

### 2.3 重點結果

- 員工自助入口 `/my/*` 已納入回歸測試並通過。
- 管理後台核心 CRUD 頁面已覆蓋：部門、員工、班別、假別、年資、假期額度、行事曆、公司設定。
- 管理端紀錄頁已覆蓋：請假紀錄、加班紀錄、補卡紀錄。
- 跨模組整合已覆蓋：特休扣額度、代理簽核接手、補班日工作日判定。

## 3. Admin_Test_Cases 與自動化覆蓋差距

### 3.1 覆蓋概況

- `docs/test/Admin_Test_Cases.md` 目前共有 80 個 TC 編號（含補入的 TC-A-LOGIN-06）。
- `admin/e2e/*.spec.ts` 目前共覆蓋 80 個 TC 編號。
- 目前案例編號覆蓋率：100%。

計算方式：`80 / 80 = 100%`

### 3.2 尚未自動化的案例

- 目前已無尚未自動化的 `Admin_Test_Cases` 案例。

### 3.3 規格多出的自動化案例

- 無。TC-A-LOGIN-06 已補入 `Admin_Test_Cases.md`，TC-A-LS-04 已補入 spec。

### 3.4 文件與實作的可見落差

- 文件中的帳號示例使用 `ADMIN01` / `BOSS01`，目前實際測試 fixture 使用 `ADMIN001` / `BOSS001`。
- 文件中的自助入口選單文案為「我的假期額度」，目前實際 UI 為「假期餘額」。
- `TC-A-MY-18` 文件預期頁面標題為「我的假期額度」，實際頁面標題為「{year} 年假期餘額」。

## 4. 建議的下一步補強順序

1. 將 `admin/e2e/*.spec.ts` 納入 CI，避免代理簽核與補卡資料條件再次回歸。
2. 視需要補一輪完整 admin suite 回歸，確認目前新增的整合案例與既有資料長期共存時仍穩定。
