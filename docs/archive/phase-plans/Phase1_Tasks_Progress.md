# Phase 1 任務進度追蹤

> **用途：** 追蹤 Phase 1 每個子任務的執行狀態，中斷後可從此文件確認進度並繼續
> **前置條件：** Phase 0.1 ✅ 完成（Migrations + Entities + Seeds 全部就緒）
> **驗證策略：** Phase 1 暫不實作登入驗證，API 透過 `x-employee-id` HTTP Header 模擬身份
> **最後更新：** 2026-03-07

---

## 整體進度

| 子任務 | 名稱                                                                   | 狀態    |
| ------ | ---------------------------------------------------------------------- | ------- |
| 1-BE-A | 後端共用基礎設施                                                       | ✅ 完成 |
| 1-BE-B | CompanyModule + DepartmentsModule                                      | ✅ 完成 |
| 1-BE-C | EmployeesModule                                                        | ✅ 完成 |
| 1-BE-D | ShiftsModule + LeaveTypesModule + LeaveSeniorityModule                 | ✅ 完成 |
| 1-BE-E | LeaveBalancesModule + HolidaysModule                                   | ✅ 完成 |
| 1-FE-A | 前端 Layout + Router + 共用設定                                        | ✅ 完成 |
| 1-FE-B | CompanySettingsPage + DepartmentsPage + ShiftsPage                     | ✅ 完成 |
| 1-FE-C | EmployeesPage                                                          | ✅ 完成 |
| 1-FE-D | LeaveTypesPage + LeaveSeniorityPage + LeaveBalancesPage + HolidaysPage | ✅ 完成 |

**狀態圖示：** ⬜ 未開始 ／ 🔄 進行中 ／ ✅ 完成

---

## 1-BE-A：後端共用基礎設施

**狀態：** ✅ 完成（commit: 53169f5）

**目的：** 建立所有後續模組共用的底層設施，確保 API 回傳格式一致、錯誤處理統一、開發期身份模擬可用。

### 要做的事

**1. 統一 Response 格式攔截器**（`src/common/interceptors/response.interceptor.ts`）

```
所有成功回應自動包裝成：
{ success: true, data: T }
{ success: true, data: T[], meta: { total, page, limit } }
```

**2. 全局 Exception Filter**（`src/common/filters/http-exception.filter.ts`）

```
捕捉所有 HttpException，統一回傳：
{ success: false, error: '錯誤訊息', statusCode: 4xx/5xx }
```

**3. ValidationPipe 全局設定**（在 `main.ts` 加入）

```
whitelist: true          // 過濾未定義欄位
forbidNonWhitelisted: true
transform: true          // 自動型別轉換（string→number）
```

**4. Swagger 設定**（在 `main.ts` 加入）

```
路徑：/api-docs
標題、描述、版本
Bearer Auth scheme（為 Phase 2 預留）
```

**5. Dev Auth Guard**（`src/common/guards/dev-auth.guard.ts`）

```
讀取 x-employee-id Header
找不到 → 回傳 401
找到 → 從 DB 查詢員工並注入 req.user
```

**6. CurrentUser Decorator**（`src/common/decorators/current-user.decorator.ts`）

```
從 req.user 取出當前員工物件
```

**7. CommonModule 統整並全局 export**（`src/common/common.module.ts`）

### 完成檢查項目

- [ ] `GET /health` 回傳格式為 `{ success: true, data: { status: 'ok', ... } }`
- [ ] 呼叫不存在的路由（`GET /not-found`）回傳 `{ success: false, error: '...' }`
- [ ] 不帶 `x-employee-id` Header 呼叫任意 API → 回傳 401
- [ ] 帶有效 `x-employee-id`（ADMIN001 的 UUID）→ 正常回應
- [ ] 瀏覽 `http://localhost:3000/api-docs` 可看到 Swagger UI

---

## 1-BE-B：CompanyModule + DepartmentsModule

**狀態：** ✅ 完成（commit: 2faead4）
**前置：** 1-BE-A 完成

### 要做的事

**CompanyModule**（`src/company/`）

```
GET  /company-settings      → 取得第一筆公司設定
PUT  /company-settings      → 更新公司設定（GPS、Wi-Fi、LINE Channel）

DTO: UpdateCompanySettingsDto
  - companyName?: string
  - address?: string
  - lat?: number, lng?: number
  - geoFenceRadius?: number
  - wifiSsid?: string
  - lineChannelId?: string
  - lineChannelSecret?: string（寫入時不回傳此欄位）
```

**DepartmentsModule**（`src/departments/`）

```
GET    /departments          → 取得所有部門（含 manager 姓名）
GET    /departments/:id      → 取得單一部門
POST   /departments          → 建立部門
PATCH  /departments/:id      → 更新部門（name、managerId、isActive）
DELETE /departments/:id      → 刪除部門

業務規則：
- DELETE 前查詢 employees 表，若有員工 → 409 Conflict（回傳員工數量）
- managerId 須為有效的 Employee UUID（可選）
```

**DTO 驗證重點**

- `CreateDepartmentDto`: `name` required
- `UpdateDepartmentDto`: 全部 optional（PartialType）

### 完成檢查項目

- [ ] `GET /company-settings` 回傳初始設定（company_name = '我的公司'）
- [ ] `PUT /company-settings` 修改 geoFenceRadius，重新 GET 確認更新
- [ ] `POST /departments` 新增「工程部」
- [ ] `GET /departments` 看到新增的部門
- [ ] `PATCH /departments/:id` 修改部門名稱
- [ ] `DELETE /departments/:id` 刪除空部門 → 200 OK
- [ ] `DELETE /departments/:id` 有員工時 → 409 Conflict（含員工數量訊息）
- [ ] Swagger 可看到兩個模組的 API

---

## 1-BE-C：EmployeesModule

**狀態：** ✅ 完成（commit: 7152958）
**前置：** 1-BE-B 完成

### 要做的事

**EmployeesModule**（`src/employees/`）

```
GET    /employees            → 列表（分頁 + 搜尋 + 篩選）
GET    /employees/:id        → 單一員工（含 LINE 綁定狀態）
POST   /employees            → 建立員工
PATCH  /employees/:id        → 更新員工資料
PATCH  /employees/:id/deactivate  → 停用員工
DELETE /employees/:id        → 軟刪除（status = 'inactive'）
```

**GET /employees 查詢參數：**

```
page: number         預設 1
limit: number        預設 20，最大 100
search: string       模糊比對 name 或 emp_no（ILIKE）
departmentId: UUID
status: 'active' | 'inactive'
role: 1 | 2 | 99
```

**回傳格式（列表）：**

```json
{
  "success": true,
  "data": [...],
  "meta": { "total": 50, "page": 1, "limit": 20 }
}
```

**業務規則：**

- `emp_no` 唯一性驗證（新增/更新時）→ 409 Conflict
- 建立員工時 `password` 可選，有值則 bcryptjs hash 後存入 `password_hash`
- 停用員工（deactivate）= `status = 'inactive'`，不能停用自己（比對 x-employee-id）
- 刪除員工 = 軟刪除（同停用，或依需求直接拒絕刪除）
- 回傳員工時不回傳 `password_hash`（Entity 已設 `select: false`）

**CreateEmployeeDto 欄位：**

```
empNo*: string
name*: string
email?: string（Email 格式驗證）
phone?: string
departmentId?: UUID
position?: string
hireDate*: DateString（YYYY-MM-DD）
shiftId?: UUID
role?: 1 | 2 | 99（預設 2）
password?: string
```

### 完成檢查項目

- [ ] `GET /employees` 回傳分頁格式（meta.total 正確）
- [ ] `GET /employees?search=ADMIN` 找到管理員
- [ ] `GET /employees?role=1` 只回傳管理員
- [ ] `GET /employees?departmentId=xxx` 篩選部門
- [ ] `POST /employees` 建立新員工
- [ ] `POST /employees`（emp_no 重複）→ 409 Conflict
- [ ] `PATCH /employees/:id` 更新職稱
- [ ] `PATCH /employees/:id/deactivate` 停用員工 → status 變 inactive
- [ ] `PATCH /employees/自己/deactivate` → 403 Forbidden（不能停用自己）
- [ ] 回傳的員工物件不含 `passwordHash` 欄位

---

## 1-BE-D：ShiftsModule + LeaveTypesModule + LeaveSeniorityModule

**狀態：** ✅ 完成（commit: 3189d33）
**前置：** 1-BE-A 完成（可與 1-BE-C 並行）

### 要做的事

**ShiftsModule**（`src/shifts/`）

```
GET    /shifts               → 取得所有班別
GET    /shifts/:id
POST   /shifts               → 建立班別
PATCH  /shifts/:id           → 更新班別
DELETE /shifts/:id           → 刪除班別

業務規則：
- DELETE 前確認無員工使用此班別 → 409 Conflict（含員工數量）
- fixed 班：start_time、end_time 必填；flexible 班：min_hours 必填
- DTO 層級驗證（@ValidateIf）
```

**LeaveTypesModule**（`src/leave-types/`）

```
GET    /leave-types
GET    /leave-types/:id
POST   /leave-types
PATCH  /leave-types/:id
PATCH  /leave-types/:id/toggle   → 切換 isActive（true ↔ false）
```

**LeaveSeniorityModule**（`src/leave-seniority/`）

```
GET    /leave-seniority-rules
POST   /leave-seniority-rules
PATCH  /leave-seniority-rules/:id
DELETE /leave-seniority-rules/:id
POST   /leave-seniority-rules/preview   → 傳入月數，回傳對應天數

preview 邏輯：
  找到 seniority_months_from <= months < seniority_months_to 的規則
  若 seniority_months_to 為 NULL 則視為無上限
  找不到 → 回傳 { daysEntitled: 0 }
```

### 完成檢查項目

- [ ] `GET /shifts` 回傳 2 筆（固定班 + 彈性班，來自 Seed）
- [ ] `POST /shifts`（fixed，有 startTime/endTime）→ 建立成功
- [ ] `POST /shifts`（fixed，缺少 startTime）→ 400 Bad Request
- [ ] `DELETE /shifts/:id`（有員工使用）→ 409 Conflict
- [ ] `GET /leave-types` 回傳 6 筆（來自 Seed）
- [ ] `PATCH /leave-types/:id/toggle` 切換 isActive
- [ ] `POST /leave-seniority-rules/preview`（傳入 36）→ `{ daysEntitled: 14 }`
- [ ] `POST /leave-seniority-rules/preview`（傳入 6）→ `{ daysEntitled: 3 }`
- [ ] `POST /leave-seniority-rules/preview`（傳入 5）→ `{ daysEntitled: 0 }`

---

## 1-BE-E：LeaveBalancesModule + HolidaysModule

**狀態：** ✅ 完成（commit: 4b43e7d）
**前置：** 1-BE-D 完成

### 要做的事

**LeaveBalancesModule**（`src/leave-balances/`）

```
GET  /leave-balances             → 查詢額度（year、employeeId、leaveTypeId 篩選）
PUT  /leave-balances/:id         → 手動調整 total_days（不可為負數）
POST /leave-balances/initialize  → 批次初始化當年特休

initialize 邏輯：
  1. 取得所有 active 員工
  2. 取得特休假別（leave_type.name = '特休'）
  3. 依員工到職日計算年資（月數）
  4. 查年資規則取得 daysEntitled
  5. UPSERT leave_balances（employee_id, leave_type_id, year, total_days）
     → ON CONFLICT DO UPDATE total_days = daysEntitled（不覆蓋 used_days）
```

**HolidaysModule**（`src/holidays/`）

```
GET    /holidays?year=2026      → 必填 year 參數，依年度查詢
POST   /holidays                → 新增假日/補班日
PATCH  /holidays/:id
DELETE /holidays/:id
POST   /holidays/import         → 批次匯入

import 格式（Request Body）：
  { year: number, holidays: [{ date, name, type }] }
  → 使用 ON CONFLICT (date, type) DO NOTHING
```

### 完成檢查項目

- [ ] `GET /holidays?year=2026` 回傳 12 筆（來自 Seed）
- [ ] `GET /holidays`（無 year）→ 400 Bad Request
- [ ] `POST /holidays` 新增公司假日
- [ ] `DELETE /holidays/:id` 刪除成功
- [ ] `POST /holidays/import`（帶 JSON）→ 批次新增，重複不報錯
- [ ] `POST /leave-balances/initialize` → 管理員 leave_balance 被建立
- [ ] `GET /leave-balances?year=2026` 看到初始化的額度
- [ ] `PUT /leave-balances/:id`（total_days = -1）→ 400 Bad Request
- [ ] Swagger `/api-docs` 所有 8 個模組都有文件

---

## 1-FE-A：前端 Layout + Router + 共用設定

**狀態：** ✅ 完成（commit: 96e420e）
**前置：** 1-BE-A 完成（需後端可回應）
**工作目錄：** `/home/jinx/projects/attendance/admin/`
**設計稿參考：** `.pencil-ref/components/AppLayout/index.tsx`、`.pencil-ref/App.tsx`、`.pencil-ref/main.tsx`

### 要做的事

**1. 目錄結構建立**

```
src/
├── api/
│   ├── client.ts          （已存在，可能需微調）
│   ├── types.ts           → 所有 API Response 型別定義
│   └── hooks/             → TanStack Query hooks（每模組一個檔案）
├── components/
│   └── common/            → 共用元件（PageHeader、EmptyState 等）
├── layouts/
│   └── MainLayout.tsx     → Sider + Header + Content
├── pages/                 → 各頁面元件
└── router/
    └── index.tsx          → React Router 設定
```

**2. API 型別定義**（`src/api/types.ts`）

```typescript
// 所有後端 Entity 對應的 TypeScript 介面
interface ApiResponse<T> { success: boolean; data: T; }
interface PageResponse<T> { success: boolean; data: T[]; meta: Meta; }
interface Employee { id, empNo, name, email, departmentId, role, status, lineUserId, ... }
interface Department { id, name, managerId, isActive }
interface Shift { id, name, shiftType, startTime, endTime, flexMinutes, minHours }
// ... 其他型別
```

**3. API Hooks**（`src/api/hooks/`）

```typescript
// useCompany.ts → useCompanySettings, useUpdateCompanySettings
// useDepartments.ts → useDepartments, useCreateDepartment, ...
// useEmployees.ts → useEmployees（帶分頁參數）, useEmployee, ...
// 其他模組依此類推
```

**4. MainLayout**（`src/layouts/MainLayout.tsx`）

```
Ant Design Layout：
- Header：顯示「差勤管理系統」+ 目前無登入資訊（Phase 2 補）
- Sider：8 個選單項目，依路由高亮
  1. 公司設定  → /company
  2. 部門管理  → /departments
  3. 員工管理  → /employees
  4. 班別設定  → /shifts
  5. 假別設定  → /leave-types
  6. 年資特休  → /leave-seniority
  7. 假期額度  → /leave-balances
  8. 行事曆   → /holidays
- Content：<Outlet />
```

**5. Router 設定**（`src/router/index.tsx`）

```
/ → redirect /company
/company       → <CompanySettingsPage />（placeholder）
/departments   → <DepartmentsPage />（placeholder）
/employees     → <EmployeesPage />（placeholder）
/shifts        → <ShiftsPage />（placeholder）
/leave-types   → <LeaveTypesPage />（placeholder）
/leave-seniority → <LeaveSeniorityPage />（placeholder）
/leave-balances  → <LeaveBalancesPage />（placeholder）
/holidays      → <HolidaysPage />（placeholder）
```

**6. TanStack Query 設定**（`src/main.tsx`）

```
QueryClientProvider 包住 RouterProvider
staleTime: 30000（30 秒）
```

**注意：** 開發期間需在 api/client.ts 加上 `x-employee-id` Header（使用管理員 UUID）

### 完成檢查項目

- [ ] `npm run dev` 啟動無報錯
- [ ] 瀏覽 `http://localhost:5173` 看到 MainLayout（側邊選單 + Header）
- [ ] 點擊 8 個選單，路由正確切換（頁面可顯示 placeholder）
- [ ] 直接訪問 `/` 會自動 redirect 到 `/company`
- [ ] `src/api/types.ts` 涵蓋所有模組的型別定義

---

## 1-FE-B：CompanySettingsPage + DepartmentsPage + ShiftsPage

**狀態：** ✅ 完成（commit: b41af47）
**前置：** 1-FE-A 完成、1-BE-B/D 完成
**設計稿參考：**

- DepartmentsPage → `.pencil-ref/pages/DepartmentManagement/index.tsx`
- ShiftsPage → `.pencil-ref/pages/ShiftSettings/index.tsx`
- CompanySettingsPage → ⚠️ 無設計稿，依 Phase1_Admin_Data_Management.md 描述自行實作

### 要做的事

**CompanySettingsPage**（`src/pages/CompanySettingsPage.tsx`）

```
單一表單頁（非表格）：
- 公司名稱*、地址
- GPS 緯度、GPS 經度、圍欄半徑（公尺）
- Wi-Fi SSID
- LINE Channel ID
- 儲存按鈕（呼叫 PUT /company-settings）
- 讀取時 loading 狀態、儲存後 success toast
```

**DepartmentsPage**（`src/pages/DepartmentsPage.tsx`）

```
表格欄位：部門名稱、主管、狀態、操作（編輯、刪除）
新增/編輯 Modal：
  - 部門名稱* (Input)
  - 部門主管 (Select，從員工列表搜尋)
  - 啟用狀態 (Switch)
刪除確認 Dialog → 若有員工顯示無法刪除的提示
```

**ShiftsPage**（`src/pages/ShiftsPage.tsx`）

```
表格欄位：班別名稱、類型（Tag）、時間/工時、預設班、操作
新增/編輯 Modal（重點：動態欄位）：
  - 班別名稱*
  - 類型 Radio（固定班 / 彈性班）
  - [固定班] 上班時間 TimePicker、下班時間 TimePicker、彈性分鐘 InputNumber
  - [彈性班] 最低工時 InputNumber（min=1, step=0.5）
  - 是否預設 Switch
```

### 完成檢查項目

- [ ] 公司設定頁載入顯示現有資料
- [ ] 修改圍欄半徑，儲存後重新整理數值保留
- [ ] 部門頁顯示表格，可新增/編輯/刪除部門
- [ ] 刪除有員工的部門 → 顯示錯誤提示（不可刪除）
- [ ] 班別頁切換「固定班」↔「彈性班」表單欄位正確切換
- [ ] 新增固定班，缺少上班時間 → 表單驗證錯誤
- [ ] 刪除有員工使用的班別 → 顯示錯誤提示

---

## 1-FE-C：EmployeesPage

**狀態：** ✅ 完成（commit: 26c5fc4）
**前置：** 1-FE-A 完成、1-BE-C 完成
**設計稿參考：** `.pencil-ref/pages/EmployeeManagement/index.tsx`

### 要做的事

**EmployeesPage**（`src/pages/EmployeesPage.tsx`）

```
表格功能：
- 欄位：員工編號、姓名、部門、職稱、到職日、角色（Tag）、LINE 狀態（Tag）、
         帳號狀態（Tag）、操作（編輯、停用/啟用）
- 搜尋列：關鍵字輸入（name/empNo 模糊）+ 部門 Select 篩選 + 狀態篩選
- 分頁（Ant Design Pagination，連動 page/limit 參數）
- 右上角「新增員工」按鈕

新增/編輯 Drawer（右側滑出）：
  員工編號*     姓名*
  電子信箱      手機號碼
  部門（Select） 職稱
  到職日（DatePicker）*  預設班別（Select）
  角色（Select: 管理員/員工/老闆）
  初始密碼（僅新增時顯示）

停用確認 Modal：
  「確定要停用 {員工姓名}？停用後該員工將無法登入。」
```

**業務規則前端處理：**

- 停用自己的帳號 → 按鈕 disabled（對比 x-employee-id）
- 已停用的員工操作按鈕改為「啟用」

### 完成檢查項目

- [ ] 員工列表顯示，管理員 ADMIN001 出現在列表中
- [ ] 搜尋「ADMIN」找到管理員
- [ ] 按部門篩選，結果正確
- [ ] 切換分頁，資料正確更新
- [ ] 新增員工（填完表單）→ 列表新增一筆
- [ ] 新增員工（emp_no 重複）→ 顯示錯誤提示
- [ ] 編輯員工 → 資料更新
- [ ] 停用員工 → 狀態 Tag 變紅色「停用」
- [ ] 嘗試停用自己的帳號 → 按鈕 disabled

---

## 1-FE-D：LeaveTypesPage + LeaveSeniorityPage + LeaveBalancesPage + HolidaysPage

**狀態：** ✅ 完成（commit: 147a50f）
**前置：** 1-FE-A 完成、1-BE-D/E 完成
**設計稿參考：**

- LeaveTypesPage → `.pencil-ref/pages/LeaveTypes/index.tsx`
- HolidaysPage → `.pencil-ref/pages/CalendarManagement/index.tsx`
- LeaveSeniorityPage → ⚠️ 無設計稿，依文件描述實作
- LeaveBalancesPage → ⚠️ 無設計稿，依文件描述實作

### 要做的事

**LeaveTypesPage**（`src/pages/LeaveTypesPage.tsx`）

```
表格：假別名稱、最多天數（NULL=無限制）、需附件、帶薪、審核層級、狀態 Tag
Modal：假別名稱*、最多天數（可空）、需附件 Switch、帶薪 Switch、審核層級 Radio
操作：編輯、啟用/停用 Toggle
```

**LeaveSeniorityPage**（`src/pages/LeaveSeniorityPage.tsx`）

```
表格：年資起（月）、年資止（月，NULL=無上限）、可享天數
Modal：三個 InputNumber
預覽功能：輸入月數 → 呼叫 POST /preview → 顯示結果
```

**LeaveBalancesPage**（`src/pages/LeaveBalancesPage.tsx`）

```
查詢條件（頁面頂部）：年度 Select（必選）+ 員工 Select（可搜尋，可選）
表格：員工姓名、假別、核給天數（可 inline 編輯）、已使用、剩餘天數（唯讀）
Inline 編輯：點擊核給天數欄位 → InputNumber → Enter/失焦儲存
右上角：「初始化特休額度」按鈕（呼叫 POST /initialize，有確認 Modal）
```

**HolidaysPage**（`src/pages/HolidaysPage.tsx`）

```
年份 Tabs（前一年、當年、下一年），Tab 右側有「新增」按鈕
每個 Tab 內顯示該年假日表格：
  日期、名稱、類型（Tag：國定假日=紅、公司假日=橙、補班日=藍）、操作
Modal：日期 DatePicker*、名稱*、類型 Select*
```

### 完成檢查項目

- [ ] 假別頁顯示 6 筆 Seed 資料
- [ ] Toggle 啟用/停用假別，狀態 Tag 即時更新
- [ ] 年資規則頁：輸入 36 個月 → 預覽顯示 14 天
- [ ] 假期額度頁：選年度 2026 → 點「初始化特休」→ 管理員的特休額度出現
- [ ] inline 編輯核給天數 → Enter 儲存 → 數字更新
- [ ] 行事曆頁：2026 Tab 顯示 12 筆國定假日（來自 Seed）
- [ ] 新增公司假日 → 出現在列表
- [ ] 切換 Tab 到 2025 → 表格顯示（可能為空）

---

## 備忘：開發環境設定

### 後端開發時的 Header 設定（Postman / Swagger）

```
x-employee-id: {管理員 UUID}
# 執行以下 SQL 取得：SELECT id FROM employees WHERE emp_no = 'ADMIN001';
```

### 前端開發時的 API Client 暫時設定

在 `src/api/client.ts` 的 request interceptor 暫時加入：

```typescript
// TODO: Phase 2 改為從 JWT 取得
config.headers["x-employee-id"] = import.meta.env.VITE_DEV_EMPLOYEE_ID || "";
```

在 `.env.development` 加入：

```
VITE_DEV_EMPLOYEE_ID=<管理員UUID>
```

### 相關路徑

| 項目     | 路徑                                    |
| -------- | --------------------------------------- |
| 後端 API | `http://localhost:3000`                 |
| Swagger  | `http://localhost:3000/api-docs`        |
| 前端     | `http://localhost:5173`                 |
| 後端專案 | `/home/jinx/projects/attendance/api/`   |
| 前端專案 | `/home/jinx/projects/attendance/admin/` |

---

> **下次繼續時：** 查看「整體進度」表格，找到第一個 ⬜ 未開始 的任務開始執行。
> **建議執行順序：** 後端 A → B → C → D → E，然後前端 A → B → C → D
