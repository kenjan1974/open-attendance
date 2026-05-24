# Phase 1：後台基本資料管理

> **所屬專案：** 中小企業差勤管理系統
> **階段目標：** 建立後台所有基礎資料的 CRUD API 與 Web 管理介面，涵蓋公司設定、部門、員工、班別、假別、年資規則、行事曆、假期額度
> **預估時程：** 2 週（10 個工作天）
> **前置條件：** Phase 0.1 完成（所有 Migration 執行成功、TypeORM Entity 就緒）
> **交付物：** 所有後台基礎資料可透過 Web 介面 CRUD、Swagger API 文件更新完畢

---

## 目錄

1. [總覽與每日工作排程建議](#1-總覽與每日工作排程建議)
2. [後端 API 模組設計（NestJS）](#2-後端-api-模組設計nestjs)
3. [API Endpoint 總表](#3-api-endpoint-總表)
4. [前端頁面設計（React + Ant Design）](#4-前端頁面設計react--ant-design)
5. [各模組實作細節](#5-各模組實作細節)
6. [整合測試重點](#6-整合測試重點)
7. [Phase 1 完成檢核](#7-phase-1-完成檢核)

---

## 1. 總覽與每日工作排程建議

Phase 1 聚焦於後台 Web 應用，讓管理員可以透過瀏覽器管理所有基礎資料。本階段**不涉及登入驗證**（Phase 2 再做），開發時可先以 HTTP Header 帶入測試用 employee_id 進行 API 存取。

### 每日工作排程建議

| 天數   | 主要任務                                                                   |
| ------ | -------------------------------------------------------------------------- |
| Day 1  | 後端：CompanyModule（GET/PUT /company-settings）、DepartmentModule（CRUD） |
| Day 2  | 後端：EmployeeModule（CRUD + 停用 + LINE 綁定狀態查詢）                    |
| Day 3  | 後端：ShiftModule（CRUD，支援 fixed/flexible 欄位差異）                    |
| Day 4  | 後端：LeaveTypeModule、LeaveSeniorityModule、LeaveBalanceModule            |
| Day 5  | 後端：HolidayModule（CRUD + 按年份查詢）；更新 Swagger 文件                |
| Day 6  | 前端：基礎 Layout（側邊選單 + Header）、路由設定、公司設定頁               |
| Day 7  | 前端：部門管理頁（表格 + Modal）、員工管理頁（表格 + 表單）                |
| Day 8  | 前端：班別設定頁（fixed/flexible 欄位切換）、假別設定頁                    |
| Day 9  | 前端：年資特休規則頁、行事曆管理頁、假期額度頁                             |
| Day 10 | 整合測試、邊界處理（部門刪除前確認無員工、員工編號唯一等）                 |

---

## 2. 後端 API 模組設計（NestJS）

### 2.1 模組結構

```
src/
├── company/
│   ├── company.module.ts
│   ├── company.controller.ts
│   ├── company.service.ts
│   └── dto/
│       └── update-company-settings.dto.ts
├── departments/
│   ├── departments.module.ts
│   ├── departments.controller.ts
│   ├── departments.service.ts
│   ├── entities/
│   │   └── department.entity.ts
│   └── dto/
│       ├── create-department.dto.ts
│       └── update-department.dto.ts
├── employees/
│   ├── employees.module.ts
│   ├── employees.controller.ts
│   ├── employees.service.ts
│   ├── entities/
│   │   └── employee.entity.ts
│   └── dto/
│       ├── create-employee.dto.ts
│       └── update-employee.dto.ts
├── shifts/
│   ├── shifts.module.ts
│   ├── shifts.controller.ts
│   ├── shifts.service.ts
│   ├── entities/
│   │   └── shift.entity.ts
│   └── dto/
│       ├── create-shift.dto.ts
│       └── update-shift.dto.ts
├── leave-types/
│   ├── leave-types.module.ts
│   ├── leave-types.controller.ts
│   ├── leave-types.service.ts
│   ├── entities/
│   │   └── leave-type.entity.ts
│   └── dto/
├── leave-seniority/
│   ├── leave-seniority.module.ts
│   ├── leave-seniority.controller.ts
│   ├── leave-seniority.service.ts
│   └── dto/
├── leave-balances/
│   ├── leave-balances.module.ts
│   ├── leave-balances.controller.ts
│   ├── leave-balances.service.ts
│   └── dto/
└── holidays/
    ├── holidays.module.ts
    ├── holidays.controller.ts
    ├── holidays.service.ts
    ├── entities/
    │   └── holiday.entity.ts
    └── dto/
```

### 2.2 通用 DTO 設計原則

```typescript
// 範例：CreateEmployeeDto
import {
  IsString,
  IsEmail,
  IsDateString,
  IsOptional,
  IsIn,
  IsUUID,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateEmployeeDto {
  @ApiProperty({ example: "EMP001" })
  @IsString()
  empNo: string;

  @ApiProperty({ example: "王小明" })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: "wang@company.com" })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  departmentId?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  position?: string;

  @ApiProperty({ example: "2024-01-01" })
  @IsDateString()
  hireDate: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  shiftId?: string;

  @ApiPropertyOptional({ enum: [1, 2, 99], default: 2 })
  @IsIn([1, 2, 99])
  @IsOptional()
  role?: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  password?: string; // 建立時可選，服務層自動 bcrypt hash
}
```

### 2.3 通用 Response 格式

所有 API 回傳統一格式（見 `patterns.md`）：

```typescript
// 成功
{ success: true, data: T }
{ success: true, data: T[], meta: { total, page, limit } }

// 失敗
{ success: false, error: '錯誤訊息' }
```

---

## 3. API Endpoint 總表

### 3.1 Company（公司設定）

| Method | Path                | 說明         | 權限             |
| ------ | ------------------- | ------------ | ---------------- |
| GET    | `/company-settings` | 取得公司設定 | 管理員（role=1） |
| PUT    | `/company-settings` | 更新公司設定 | 管理員（role=1） |

### 3.2 Departments（部門）

| Method | Path               | 說明                            | 權限   |
| ------ | ------------------ | ------------------------------- | ------ |
| GET    | `/departments`     | 取得所有部門（含 manager 資訊） | 管理員 |
| GET    | `/departments/:id` | 取得單一部門                    | 管理員 |
| POST   | `/departments`     | 建立部門                        | 管理員 |
| PATCH  | `/departments/:id` | 更新部門                        | 管理員 |
| DELETE | `/departments/:id` | 刪除部門（需確認無員工）        | 管理員 |

### 3.3 Employees（員工）

| Method | Path                        | 說明                                     | 權限   |
| ------ | --------------------------- | ---------------------------------------- | ------ |
| GET    | `/employees`                | 取得員工列表（支援分頁、搜尋、部門篩選） | 管理員 |
| GET    | `/employees/:id`            | 取得單一員工（含 LINE 綁定狀態）         | 管理員 |
| POST   | `/employees`                | 建立員工                                 | 管理員 |
| PATCH  | `/employees/:id`            | 更新員工資料                             | 管理員 |
| PATCH  | `/employees/:id/deactivate` | 停用員工                                 | 管理員 |
| DELETE | `/employees/:id`            | 刪除員工（軟刪除）                       | 管理員 |

**查詢參數（GET /employees）：**

| 參數           | 型別   | 說明                   |
| -------------- | ------ | ---------------------- |
| `page`         | number | 頁碼（預設 1）         |
| `limit`        | number | 每頁筆數（預設 20）    |
| `search`       | string | 搜尋員工姓名或員工編號 |
| `departmentId` | UUID   | 按部門篩選             |
| `status`       | string | `active` / `inactive`  |
| `role`         | number | `1` / `2` / `99`       |

### 3.4 Shifts（班別）

| Method | Path          | 說明                         | 權限   |
| ------ | ------------- | ---------------------------- | ------ |
| GET    | `/shifts`     | 取得所有班別                 | 管理員 |
| GET    | `/shifts/:id` | 取得單一班別                 | 管理員 |
| POST   | `/shifts`     | 建立班別                     | 管理員 |
| PATCH  | `/shifts/:id` | 更新班別                     | 管理員 |
| DELETE | `/shifts/:id` | 刪除班別（需確認無員工使用） | 管理員 |

### 3.5 Leave Types（假別）

| Method | Path                      | 說明          | 權限   |
| ------ | ------------------------- | ------------- | ------ |
| GET    | `/leave-types`            | 取得所有假別  | 管理員 |
| GET    | `/leave-types/:id`        | 取得單一假別  | 管理員 |
| POST   | `/leave-types`            | 建立假別      | 管理員 |
| PATCH  | `/leave-types/:id`        | 更新假別      | 管理員 |
| PATCH  | `/leave-types/:id/toggle` | 啟用/停用假別 | 管理員 |

### 3.6 Leave Seniority Rules（年資特休規則）

| Method | Path                             | 說明                 | 權限   |
| ------ | -------------------------------- | -------------------- | ------ |
| GET    | `/leave-seniority-rules`         | 取得所有年資規則     | 管理員 |
| POST   | `/leave-seniority-rules`         | 建立規則             | 管理員 |
| PATCH  | `/leave-seniority-rules/:id`     | 更新規則             | 管理員 |
| DELETE | `/leave-seniority-rules/:id`     | 刪除規則             | 管理員 |
| POST   | `/leave-seniority-rules/preview` | 預覽特定年資對應天數 | 管理員 |

### 3.7 Leave Balances（假期額度）

| Method | Path                         | 說明                                     | 權限   |
| ------ | ---------------------------- | ---------------------------------------- | ------ |
| GET    | `/leave-balances`            | 查詢假期額度（支援年度、員工、假別篩選） | 管理員 |
| PUT    | `/leave-balances/:id`        | 手動調整 total_days                      | 管理員 |
| POST   | `/leave-balances/initialize` | 批次初始化當年度特休額度                 | 管理員 |

> ⚠️ **前端注意**：`GET /leave-balances` 的 `year` 為**必填**查詢參數，不帶會回傳 400。
> 前端頁面載入時必須預設帶入當年度，例如 `?year=2026`。

### 3.8 Holidays（行事曆）

| Method | Path               | 說明                           | 權限   |
| ------ | ------------------ | ------------------------------ | ------ |
| GET    | `/holidays`        | 查詢假日（必填 `year` 參數）   | 管理員 |
| POST   | `/holidays`        | 新增假日/補班日                | 管理員 |
| PATCH  | `/holidays/:id`    | 更新假日資料                   | 管理員 |
| DELETE | `/holidays/:id`    | 刪除假日                       | 管理員 |
| POST   | `/holidays/import` | 匯入行政院公告國定假日（JSON） | 管理員 |

---

## 4. 前端頁面設計（React + Ant Design）

### 4.1 整體 Layout 結構

```
┌─────────────────────────────────────────────────────────┐
│  Header（公司名稱、登出按鈕、用戶資訊）                    │
├──────────────┬──────────────────────────────────────────┤
│  側邊選單     │  主內容區域                               │
│              │                                          │
│  ▸ 公司設定  │  <RouterOutlet />                        │
│  ▸ 部門管理  │                                          │
│  ▸ 員工管理  │                                          │
│  ▸ 班別設定  │                                          │
│  ▸ 假別設定  │                                          │
│  ▸ 年資特休  │                                          │
│  ▸ 行事曆   │                                          │
│  ▸ 假期額度  │                                          │
│              │                                          │
└──────────────┴──────────────────────────────────────────┘
```

### 4.2 路由設定

```typescript
// src/router/index.tsx
import { createBrowserRouter } from 'react-router-dom';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <Navigate to="/company" replace /> },
      { path: 'company',    element: <CompanySettingsPage /> },
      { path: 'departments', element: <DepartmentsPage /> },
      { path: 'employees',  element: <EmployeesPage /> },
      { path: 'shifts',     element: <ShiftsPage /> },
      { path: 'leave-types', element: <LeaveTypesPage /> },
      { path: 'leave-seniority', element: <LeaveSeniorityPage /> },
      { path: 'leave-balances', element: <LeaveBalancesPage /> },
      { path: 'holidays',   element: <HolidaysPage /> },
    ],
  },
]);
```

### 4.3 頁面清單

| 頁面         | 路由               | 主要元件                                  |
| ------------ | ------------------ | ----------------------------------------- |
| 公司設定     | `/company`         | 單一表單（非表格）                        |
| 部門管理     | `/departments`     | 表格 + 新增/編輯 Modal                    |
| 員工管理     | `/employees`       | 表格（含搜尋/篩選）+ 新增/編輯抽屜 Drawer |
| 班別設定     | `/shifts`          | 表格 + Modal（fixed/flexible 切換欄位）   |
| 假別設定     | `/leave-types`     | 表格 + Modal                              |
| 年資特休規則 | `/leave-seniority` | 表格 + Modal + 預覽查詢                   |
| 假期額度     | `/leave-balances`  | 按年度 + 員工查詢，可手動調整             |
| 行事曆管理   | `/holidays`        | 按年份 Tab，表格 + 新增 Modal             |

---

## 5. 各模組實作細節

### 5.1 員工管理頁（最複雜頁面）

**表格欄位：**

| 欄位      | 說明                                         |
| --------- | -------------------------------------------- |
| 員工編號  | emp_no，可搜尋                               |
| 姓名      | name，可搜尋                                 |
| 部門      | department.name                              |
| 職稱      | position                                     |
| 到職日    | hire_date                                    |
| 角色      | role 顯示為「管理員/員工/老闆」              |
| LINE 狀態 | line_user_id 是否存在，顯示「已綁定/未綁定」 |
| 狀態      | status，顯示 Tag（綠色=在職/紅色=停用）      |
| 操作      | 編輯、停用/啟用按鈕                          |

**新增/編輯 Drawer 欄位：**

```
員工編號*       姓名*
電子信箱        手機號碼
部門（Select）  職稱
到職日（DatePicker）* 預設班別（Select）
角色（Select）  初始密碼（建立時顯示）
```

**業務規則：**

- 員工編號不可重複（即時驗證）
- 停用員工不刪除資料，僅改 `status = 'inactive'`
- 管理員不可停用自己（防呆）

### 5.2 班別設定頁（固定班/彈性班切換）

**fixed 班顯示欄位：**

- 上班時間（TimePicker）
- 下班時間（TimePicker）
- 彈性分鐘數（InputNumber，0 表示不容許遲到）

**flexible 班顯示欄位：**

- 最低工時（InputNumber，e.g. 9.5）

```typescript
// 前端動態欄位控制
const ShiftForm = () => {
  const [shiftType, setShiftType] = useState<'fixed' | 'flexible'>('fixed');

  return (
    <Form>
      <Form.Item name="name" label="班別名稱" rules={[{ required: true }]}>
        <Input />
      </Form.Item>
      <Form.Item name="shiftType" label="班別類型">
        <Radio.Group onChange={(e) => setShiftType(e.target.value)}>
          <Radio value="fixed">固定班</Radio>
          <Radio value="flexible">彈性班</Radio>
        </Radio.Group>
      </Form.Item>
      {shiftType === 'fixed' && (
        <>
          <Form.Item name="startTime" label="上班時間">
            <TimePicker format="HH:mm" />
          </Form.Item>
          <Form.Item name="endTime" label="下班時間">
            <TimePicker format="HH:mm" />
          </Form.Item>
          <Form.Item name="flexMinutes" label="彈性分鐘">
            <InputNumber min={0} max={60} />
          </Form.Item>
        </>
      )}
      {shiftType === 'flexible' && (
        <Form.Item name="minHours" label="最低工時（小時）">
          <InputNumber min={1} max={24} step={0.5} />
        </Form.Item>
      )}
    </Form>
  );
};
```

### 5.3 行事曆管理頁

**按年份 Tab 切換：**

```typescript
const HolidaysPage = () => {
  const currentYear = new Date().getFullYear();
  const [activeYear, setActiveYear] = useState(currentYear);

  return (
    <Tabs
      activeKey={String(activeYear)}
      onChange={(key) => setActiveYear(Number(key))}
      tabBarExtraContent={<AddHolidayButton year={activeYear} />}
    >
      {[currentYear - 1, currentYear, currentYear + 1].map(year => (
        <Tabs.TabPane tab={`${year} 年`} key={String(year)}>
          <HolidaysTable year={year} />
        </Tabs.TabPane>
      ))}
    </Tabs>
  );
};
```

**表格欄位：**

- 日期、名稱、類型（Tag 顏色區分：國定假日=紅色、公司假日=橙色、補班日=藍色）、操作

### 5.4 假期額度頁

**查詢條件：**

- 年度（Select，預設當年）
- 員工（Select，可搜尋）

> ⚠️ **實作注意**：`GET /leave-balances` 的 `year` 參數為**必填**，不帶會回傳 400。
> 頁面初始化時必須預設帶入當年度，切換年度時立即重新 query。
>
> ```typescript
> // 正確用法
> const [year, setYear] = useState(new Date().getFullYear());
> useQuery({
>   queryKey: ["leave-balances", year],
>   queryFn: () => api.get(`/leave-balances?year=${year}`),
> });
> ```

**表格欄位：**

- 員工姓名、假別、核給天數（可編輯）、已使用、剩餘天數

**手動調整：**

- 點擊「核給天數」欄位進入 inline 編輯，修改後按 Enter 儲存

---

## 6. 整合測試重點

### 6.1 後端 API 測試情境

| 測試情境                           | 預期行為               |
| ---------------------------------- | ---------------------- |
| 建立員工，emp_no 已存在            | 回傳 409 Conflict      |
| 刪除部門，部門下有員工             | 回傳 409，顯示員工數量 |
| 刪除班別，有員工使用中             | 回傳 409，顯示員工數量 |
| 更新假期額度為負數                 | 回傳 400 Bad Request   |
| 建立班別 fixed 但未填 start_time   | 回傳 400 Bad Request   |
| 建立同一年同一日期重複假日         | 回傳 409 Conflict      |
| 停用員工後嘗試登入（Phase 2 驗證） | 應無法登入             |

### 6.2 前端 E2E 測試情境

| 測試流程                              | 驗收標準           |
| ------------------------------------- | ------------------ |
| 新增部門 → 在員工表單部門選單出現     | 資料即時同步       |
| 新增員工 → 員工列表出現新資料         | 新增後自動刷新     |
| 停用員工 → 狀態 Tag 變為紅色「停用」  | 視覺即時反映       |
| 修改班別類型 → 表單切換對應欄位       | 動態欄位切換正確   |
| 假期額度 inline 編輯後儲存 → 資料更新 | 儲存後不需重新整理 |

---

## 7. Phase 1 完成檢核

### 7.1 後端 API 檢核清單

| #   | 檢核項目                                  | 驗證方式                                                      | 通過 |
| --- | ----------------------------------------- | ------------------------------------------------------------- | ---- |
| 1   | 所有 CRUD API 皆回傳正確 HTTP Status Code | Swagger 逐一測試                                              | ✅   |
| 2   | 分頁查詢（page/limit）功能正確            | GET /employees?page=1&limit=5                                 | ✅   |
| 3   | 員工搜尋（姓名 + 員工編號模糊查詢）正確   | GET /employees?search=王                                      | ✅   |
| 4   | 假別 toggle 啟用/停用                     | PATCH /leave-types/:id/toggle                                 | ✅   |
| 5   | 年資規則預覽正確計算                      | POST /leave-seniority-rules/preview（傳入 36 個月應得 14 天） | ✅   |
| 6   | 假期額度批次初始化                        | POST /leave-balances/initialize                               | ✅   |
| 7   | 國定假日匯入                              | POST /holidays/import                                         | ✅   |
| 8   | Swagger 文件所有 API 有描述               | 瀏覽 http://localhost:3000/api-docs                           | ✅   |

### 7.2 前端頁面檢核清單

> 自動化測試日期：2026-03-08　測試報告：`docs/test/Phase1_Admin_Test_Report.md`

| #   | 檢核項目                         | 驗證方式              | 通過 |
| --- | -------------------------------- | --------------------- | ---- |
| 1   | 側邊選單 8 個項目皆可點擊導覽    | Playwright 自動化測試 | ✅   |
| 2   | 公司設定可儲存並重新載入         | Playwright 自動化測試 | ✅   |
| 3   | 部門 CRUD 完整流程               | Playwright 自動化測試 | ✅   |
| 4   | 員工 CRUD + 停用流程             | Playwright 自動化測試 | ✅   |
| 5   | 員工表格搜尋與篩選               | Playwright 自動化測試 | ✅   |
| 6   | 班別 fixed/flexible 欄位切換正確 | Playwright 自動化測試 | ✅   |
| 7   | 行事曆按年份 Tab 切換資料正確    | Playwright 自動化測試 | ✅   |
| 8   | 假期額度 inline 編輯並儲存       | Playwright 自動化測試 | ✅   |
| 9   | 表單驗證錯誤提示顯示（必填未填） | Playwright 自動化測試 | ✅   |
| 10  | API 錯誤時 UI 顯示錯誤訊息       | Playwright 自動化測試 | ✅   |

⚠️ **發現 2 個 Bug 及 5 項 UX 建議**，詳見測試報告。Bug #1（搜尋需按 Enter）和 Bug #2（停用後無法啟用）建議在進入 Phase 2 前修復。

### 7.3 Phase 1 交付物清單

| 交付物                  | 說明                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------- |
| 後端 8 個 NestJS Module | Company, Department, Employee, Shift, LeaveType, LeaveSeniority, LeaveBalance, Holiday |
| Swagger API 文件        | 所有 Endpoint 有描述、範例、回應格式                                                   |
| 前端 8 個頁面           | 公司設定、部門、員工、班別、假別、年資規則、假期額度、行事曆                           |
| 前端 Layout 骨架        | 側邊選單、Header、路由設定                                                             |
| API Client 設定         | Axios instance、通用錯誤處理                                                           |

---

> **Phase 1 完成後，即可進入 Phase 2：登入與身分驗證。**
> Phase 2 將在 Phase 1 建立的員工資料基礎上，實作帳密登入、JWT 機制與 LINE OAuth 流程。
