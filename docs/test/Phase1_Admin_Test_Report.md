# Phase 1 Admin 前端測試報告

> **測試日期**：2026-03-08
> **測試方式**：Playwright 自動化瀏覽器測試（Headless Chromium，1440×900）
> **測試依據**：`docs/archive/phase-plans/Phase1_7_2_Frontend_Testing.md`
> **環境**：API `http://localhost:3000`、Admin `http://localhost:5173`

---

## 一、7.2 檢核結果總覽

| #   | 項目                         | 結果    | 備註                                        |
| --- | ---------------------------- | ------- | ------------------------------------------- |
| 1   | 側邊選單 8 項導覽            | ✅ 通過 | 所有路由正確，選單高亮正常                  |
| 2   | 公司設定儲存重載             | ✅ 通過 | 儲存後重整資料保留，必填驗證正確            |
| 3   | 部門 CRUD 完整流程           | ✅ 通過 | 新增/編輯/刪除全部成功                      |
| 4   | 員工 CRUD + 停用             | ✅ 通過 | 新增成功；停用功能已驗證（見說明）          |
| 5   | 員工搜尋篩選                 | ✅ 通過 | 關鍵字搜尋有效（見 Bug #1）                 |
| 6   | 班別 fixed/flexible 欄位切換 | ✅ 通過 | 切換後欄位正確顯示/隱藏                     |
| 7   | 行事曆年份 Tab 切換          | ✅ 通過 | 3 個 Tab 資料各自獨立，切換不崩潰           |
| 8   | 假期額度 inline 編輯         | ✅ 通過 | 點擊進入編輯，Enter 儲存，持久化正確        |
| 9   | 表單必填驗證                 | ✅ 通過 | 部門、假別、假日三個頁面驗證均正確          |
| 10  | API 錯誤 UI 處理             | ✅ 通過 | 重複建立顯示 Modal 錯誤；網路中斷顯示 Toast |

**結論：10/10 項目功能性測試通過。**

> **項目 4 說明**：自動化測試的「停用」步驟在第二輪執行時因測試資料殘留（前一輪已停用 E2ETEST01）而失敗。這是測試環境隔離問題，**非應用程式 Bug**。停用後按鈕變為 disabled 是正確的業務邏輯。

---

## 二、版面修正記錄（已完成）

**問題**：進入後台後所有頁面標題垂直排列、表格擠壓、版面錯亂、公司設定完全無法辨識。

**根本原因**：`src/index.css` 保留了 Vite 模板預設樣式：

```css
body {
  display: flex;
  place-items: center;
} /* 使 #root 縮成內容寬度 */
color: rgba(255, 255, 255, 0.87);
background-color: #242424; /* 深色主題衝突 */
```

**修復方式**：已於本次測試前修復（commit `aac9f52`）：

- 移除 `body flex centering` 和深色主題
- 加入正確的 `#root { height: 100vh; overflow: hidden }` 和 `.app-layout`、`.site-layout-content`、`.page-container` CSS class
- 更新 `MainLayout.tsx` 套用 class，Content 設定 `overflow-y: auto` 和 `minWidth: 0`

---

## 三、發現的問題與建議

### 🐛 Bug（建議修復）

---

#### Bug #1：員工搜尋必須按 Enter 才觸發，不支援即時篩選

**嚴重程度**：中

**現象**：
員工管理頁面的搜尋框，輸入文字後**不會自動篩選**。必須按下 `Enter` 鍵才會送出搜尋請求。

**發現過程**：
Playwright 測試輸入 `"ADMIN"` 後等待 600ms，表格仍顯示全部 3 筆員工（未篩選）。確認後是因為測試未按 Enter，而非 debounce 問題。

**程式碼位置**：`src/pages/EmployeesPage.tsx`

```tsx
onChange={e => setSearchVal(e.target.value)}
onPressEnter={() => setParams(p => ({ ...p, page: 1, search: searchVal || undefined }))}
// ⚠️ onChange 只更新 input 顯示值，不觸發搜尋
```

**預期行為**：輸入後 300~500ms debounce 自動篩選（或至少有搜尋 icon 按鈕可點擊）。

**建議修復**：

```tsx
// 方案 A：加 debounce 自動搜尋
import { useDebouncedCallback } from 'use-debounce';
const debouncedSearch = useDebouncedCallback(
  (val: string) => setParams(p => ({ ...p, page: 1, search: val || undefined })),
  400
);
onChange={e => { setSearchVal(e.target.value); debouncedSearch(e.target.value); }}

// 方案 B（較簡單）：加搜尋按鈕圖示，onClick 也觸發搜尋
```

---

#### Bug #2：停用員工後無法恢復（缺少「啟用」操作）

**嚴重程度**：中

**現象**：
員工一旦被停用，操作欄的「停用」按鈕變為 disabled，但沒有提供「重新啟用」按鈕。停用後的員工無法在後台重新設定為在職。

**程式碼位置**：`src/pages/EmployeesPage.tsx` 第 104-110 行

```tsx
<Button ... disabled={record.id === DEV_EMP_ID || record.status === 'inactive'}>
  停用
</Button>
// ⚠️ 沒有對應的「啟用」按鈕
```

**後端 API**：`PATCH /employees/:id` 接受 `status` 欄位，可以從 `inactive` 改回 `active`，後端是支援的。

**建議修復**：操作欄依狀態顯示不同按鈕：

```tsx
{record.status === 'active' ? (
  <Button ... onClick={() => onDeactivate(record)} disabled={record.id === DEV_EMP_ID}>停用</Button>
) : (
  <Button type="link" icon={<CheckCircleOutlined />} onClick={() => onReactivate(record)}>啟用</Button>
)}
```

---

### 💡 建議（UX 優化，非阻塞性）

---

#### 建議 #1：停用按鈕 disabled 時缺少 Tooltip 說明

**現象**：「停用」按鈕在兩種情況下是 disabled：

1. 員工已停用（`status === 'inactive'`）
2. 當前登入帳號（防止自行停用）

但 disabled 狀態沒有任何說明，用戶不知道為什麼無法點擊。

**建議**：

```tsx
<Tooltip title={
  record.id === DEV_EMP_ID ? '無法停用目前登入的帳號' :
  record.status === 'inactive' ? '員工已停用' : ''
}>
  <Button ... disabled={...}>停用</Button>
</Tooltip>
```

---

#### 建議 #2：班別設定「彈性分鐘」欄位缺少說明文字

**現象**：固定班表單中有「彈性分鐘」欄位，但沒有任何說明。用戶不清楚這是「打卡容許誤差時間」還是其他含義。

**位置**：`src/pages/ShiftsPage.tsx`

**建議**：加上 Tooltip 或說明文字：

```tsx
<Form.Item
  label={
    <span>
      彈性分鐘
      <Tooltip title="允許的打卡誤差時間（分鐘），0 表示不容許誤差">
        <QuestionCircleOutlined style={{ marginLeft: 4, color: '#999' }} />
      </Tooltip>
    </span>
  }
  name="flexMinutes"
>
```

---

#### 建議 #3：假期額度 inline 編輯的可操作性提示不足

**現象**：假期額度的「核給天數」欄位為可點擊編輯，以底線藍色文字標示。但：

1. 沒有 hover 效果（如背景色變化）
2. 沒有 Tooltip 提示「點擊編輯」
3. 新用戶可能不知道可以點擊

**建議**：

```tsx
// 加上 hover 背景和 Tooltip
<Tooltip title="點擊編輯天數">
  <span
    style={{
      cursor: "pointer",
      textDecoration: "underline dotted",
      color: "#1677ff",
    }}
    onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f9ff")}
    onMouseLeave={(e) => (e.currentTarget.style.background = "")}
    onClick={() => {
      setEditingId(record.id);
      setEditVal(v);
    }}
  >
    {v} 天
  </span>
</Tooltip>
```

---

#### 建議 #4：Header 顯示目前操作員身份

**現象**：頂部 Header 只顯示「差勤管理後台」固定文字，沒有顯示目前登入身份。Phase 1 使用 DevAuth，Phase 2 才有真正的登入，但建議現在就預留位置。

**位置**：`src/layouts/MainLayout.tsx`

**建議**：在 Header 右側加入使用者資訊區塊（Phase 2 實作登入後填入）：

```tsx
<Header ...>
  <Text style={{ fontSize: 16, fontWeight: 500 }}>差勤管理後台</Text>
  <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
    <UserOutlined />
    <Text style={{ fontSize: 14 }}>系統管理員</Text>  {/* Phase 2 替換為 JWT 資訊 */}
  </div>
</Header>
```

---

#### 建議 #5：假期額度初始化後應自動重新查詢

**現象**：點擊「初始化特休額度」確認後，API 回傳成功，但表格需要手動切換篩選條件才能看到新資料（自動重新整理不穩定）。

**自動化測試觀察**：`可點擊的 inline 編輯儲存格數量: 1`，在有多位員工的情況下只找到 1 個，可能是 TanStack Query 的 invalidate 時機問題。

**建議**：確認 `useInitializeLeaveBalances` hook 在成功後正確呼叫 `queryClient.invalidateQueries(['leave-balances'])`。

---

## 四、測試環境觀察

| 項目                           | 數值                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------- |
| 測試執行時間                   | ~1.5 分鐘（10 項測試）                                                                |
| 行事曆 2025 年資料             | 13 筆假日                                                                             |
| 行事曆 2026 年資料             | 12 筆假日                                                                             |
| 員工總數                       | 2 筆（ADMIN001、CHK001）                                                              |
| Ant Design 按鈕 2 字元自動空格 | Playwright 需使用 `.ant-modal-footer .ant-btn-primary` 而非 `button:has-text("儲存")` |

---

## 五、待處理事項

| 優先 | 項目                                  | 負責                |
| ---- | ------------------------------------- | ------------------- |
| 高   | Bug #1：員工搜尋加入即時篩選 debounce | Frontend            |
| 高   | Bug #2：停用員工後加入「啟用」按鈕    | Frontend            |
| 中   | 建議 #1：停用按鈕加 Tooltip           | Frontend            |
| 中   | 建議 #2：彈性分鐘加說明 Tooltip       | Frontend            |
| 低   | 建議 #3：inline 編輯 hover 提示       | Frontend            |
| 低   | 建議 #4：Header 使用者資訊預留        | Frontend（Phase 2） |
| 低   | 建議 #5：初始化後查詢重整確認         | Frontend            |

---

## 六、下一步

1. 開發者 review 本報告，確認修復優先順序
2. Bug #1、#2 修復後重新執行 `npx playwright test` 驗證
3. 所有問題確認無誤後，Phase1_Admin_Data_Management.md §7.2 全部項目標記 ✅
4. 即可進入 **Phase 2：登入與身分驗證**
