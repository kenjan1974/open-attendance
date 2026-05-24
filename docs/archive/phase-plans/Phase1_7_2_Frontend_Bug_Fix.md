# Phase 1 — 7.2 前端測試 Bug 修復計畫

> **建立日期**：2026-03-08  
> **來源**：Playwright 自動化測試（`Phase1_Admin_Test_Report.md`）  
> **修復版本**：admin dev branch

---

## 概述

Phase 1 7.2 自動化測試完成後，發現 2 個功能性 Bug 需修復，並有 5 項 UX 改進建議。  
本文件記錄修復計畫、實作細節與驗證結果。

---

## Bug 清單

### Bug #1：員工搜尋需按 Enter（無即時篩選）

| 項目         | 說明                                                                                 |
| ------------ | ------------------------------------------------------------------------------------ |
| **影響頁面** | `EmployeesPage.tsx`                                                                  |
| **問題描述** | 搜尋框 `onChange` 只更新 `searchVal` 顯示狀態，實際 API 查詢僅在按 `Enter` 時觸發    |
| **問題根因** | `onPressEnter` 才呼叫 `setParams`，`onChange` 不觸發任何查詢                         |
| **影響程度** | 中 — 功能可用但使用體驗不符一般 SPA 搜尋期望                                         |
| **修復方案** | 在 `onChange` 加入 `useRef` + `setTimeout` debounce（400ms），輸入停止後自動觸發搜尋 |

**受影響程式碼（修復前）：**

```tsx
// admin/src/pages/EmployeesPage.tsx
const [searchVal, setSearchVal] = useState('');
...
onChange={e => setSearchVal(e.target.value)}
onPressEnter={() => setParams(p => ({ ...p, page: 1, search: searchVal || undefined }))}
```

**修復方案（debounce）：**

```tsx
const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  const val = e.target.value;
  setSearchVal(val);
  if (debounceRef.current) clearTimeout(debounceRef.current);
  debounceRef.current = setTimeout(() => {
    setParams((p) => ({ ...p, page: 1, search: val || undefined }));
  }, 400);
};
```

---

### Bug #2：停用員工後無法重新啟用

| 項目         | 說明                                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **影響範圍** | `EmployeesPage.tsx` + `useEmployees.ts` + API                                                                                                    |
| **問題描述** | `status === 'inactive'` 的員工，操作欄只有 disabled 的「停用」按鈕，無任何啟用管道                                                               |
| **問題根因** | 前端未實作「啟用」按鈕；API 也缺少 `PATCH /employees/:id/activate` 端點                                                                          |
| **影響程度** | 中 — 停用後的員工資料無法恢復，只能直接操作資料庫                                                                                                |
| **修復方案** | 1. API 新增 `activate` 端點及 service method<br>2. 前端新增 `useReactivateEmployee` hook<br>3. `EmployeesPage` inactive 員工顯示綠色「啟用」按鈕 |

**API 修復（api/src/employees/employees.service.ts）：**

```ts
async activate(id: string): Promise<Employee> {
  const employee = await this.findOne(id);
  employee.status = 'active';
  return this.repo.save(employee);
}
```

**API 控制器（api/src/employees/employees.controller.ts）：**

```ts
@Patch(':id/activate')
@ApiOperation({ summary: '重新啟用員工帳號' })
activate(@Param('id', ParseUUIDPipe) id: string) {
  return this.service.activate(id);
}
```

**前端 Hook（admin/src/api/hooks/useEmployees.ts）：**

```ts
export function useReactivateEmployee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.patch<ApiResponse<Employee>>(
        `/employees/${id}/activate`,
      );
      return data.data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees"] }),
  });
}
```

**前端 UI（EmployeesPage.tsx 操作欄）：**

- `status === 'active'`：顯示「停用」按鈕（原邏輯不變）
- `status === 'inactive'`：顯示「啟用」按鈕（綠色 link，icon: `PlayCircleOutlined`）

---

## UX 改進清單

> UX-1 隨 Bug #2 一併完成；UX-2、UX-3 本次實作；UX-4、UX-5 已記錄於 Phase 2 待辦。

| #    | 描述                                                            | 位置              | 優先 | 狀態                   |
| ---- | --------------------------------------------------------------- | ----------------- | ---- | ---------------------- |
| UX-1 | 「停用」按鈕 disabled 時加 Tooltip 說明原因（「不能停用自己」） | EmployeesPage     | 低   | ✅ 已完成（隨 Bug #2） |
| UX-2 | 班別「彈性分鐘」欄位加說明文字（容許打卡誤差分鐘數）            | ShiftsPage        | 低   | ✅ 已完成              |
| UX-3 | 假期額度 inline 編輯加 hover 提示（「點擊編輯」）               | LeaveBalancesPage | 低   | ✅ 已完成              |
| UX-4 | Header 右側預留使用者名稱 / 角色顯示區（Phase 2 JWT 後填入）    | MainLayout        | 低   | 📋 Phase 2 待實作      |
| UX-5 | 初始化假期額度後確認 TanStack Query invalidate 是否即時更新     | LeaveBalancesPage | 低   | 📋 Phase 2 驗證        |

---

## 修復過程記錄

### API 修復

#### 新增 activate service method

**檔案**：`api/src/employees/employees.service.ts`  
**變更**：在 `deactivate` 方法後新增 `activate` 方法，設定 `status = 'active'` 並 save。

```ts
async activate(id: string): Promise<Employee> {
  const employee = await this.findOne(id);
  employee.status = 'active';
  return this.repo.save(employee);
}
```

#### 新增 activate controller endpoint

**檔案**：`api/src/employees/employees.controller.ts`  
**變更**：新增 `@Patch(':id/activate')` 端點，呼叫 `service.activate(id)`。

### 前端修復

#### useReactivateEmployee hook

**檔案**：`admin/src/api/hooks/useEmployees.ts`  
**變更**：新增 `useReactivateEmployee` export，呼叫 `PATCH /employees/:id/activate`，成功後 invalidate `employees` query。

#### EmployeesPage 修復

**檔案**：`admin/src/pages/EmployeesPage.tsx`

**Bug #1 — debounce 搜尋：**

- 新增 `useRef` import
- 新增 `debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)`
- 新增 `handleSearchChange`（設定 searchVal + clearTimeout + 400ms debounce → setParams）
- `onChange` 改用 `handleSearchChange`
- `onPressEnter` 保留立即搜尋（clearTimeout + setParams）
- `onClear` 也 clearTimeout

**Bug #2 — 啟用按鈕：**

- import `PlayCircleOutlined`, `Tooltip`
- import `useReactivateEmployee`
- 新增 `onReactivate`（confirm dialog + mutateAsync + success/error message）
- 操作欄改為條件渲染：`status === 'inactive'` → 綠色「啟用」按鈕；`status === 'active'` → 「停用」按鈕
- 「停用」按鈕 disabled 時（自己帳號）加 Tooltip 說明原因（同時修復 UX-1）
- 欄位寬度從 120 → 140（容納兩個按鈕）

---

## 測試驗證

### Playwright 迴歸測試結果

**執行日期**：2026-03-08  
**環境**：Playwright Headless Chromium + Vite dev server + NestJS API

| #   | 測試項目                     | 結果 | 說明                                                    |
| --- | ---------------------------- | ---- | ------------------------------------------------------- |
| 1   | 側邊選單 8 項導覽            | ✅   | 全部路由正常                                            |
| 2   | 公司設定儲存重載             | ✅   | 資料持久化正確                                          |
| 3   | 部門 CRUD 流程               | ✅   | 新增/編輯/刪除均正常                                    |
| 4   | 員工 CRUD + **停用 + 啟用**  | ✅   | **Bug #2 修復驗證通過**                                 |
| 5   | 員工搜尋篩選（**debounce**） | ✅   | **Bug #1 修復驗證通過**（未按 Enter，400ms 後自動篩選） |
| 6   | 班別類型欄位切換             | ✅   | fixed/flexible 切換正確                                 |
| 7   | 行事曆年份 Tab 切換          | ✅   | 3 個年份 Tab 均正常                                     |
| 8   | 假期額度 inline 編輯         | ✅   | Enter 儲存正確                                          |
| 9   | 表單必填驗證提示             | ✅   | 錯誤訊息正確顯示                                        |
| 10  | API 錯誤 UI 處理             | ✅   | 網路攔截後顯示錯誤提示                                  |

**10/10 通過**　總執行時間：~42 秒

---

## 修復後提交資訊

| 倉庫     | Commit    | 說明                                             |
| -------- | --------- | ------------------------------------------------ |
| `api/`   | `6d4392f` | fix(employees): 新增 activate 端點               |
| `admin/` | `b1d9b5f` | fix(employees): 搜尋 debounce + 停用員工啟用功能 |
| `docs/`  | `df06e67` | docs: 更新 Phase 1 7.2 測試相關文件              |
