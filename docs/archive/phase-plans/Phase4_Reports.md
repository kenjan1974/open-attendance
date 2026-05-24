# Phase 4：報表模組

> **所屬專案：** 中小企業差勤管理系統
> **階段目標：** 實作管理者所需的三大報表（每日出勤總覽、月出勤報表、薪資輔助報表）及 Excel 匯出功能
> **前置條件：** Phase 3 完成（打卡 API 與異常偵測就緒）
> **交付物：** 5 支報表 API + 3 個 Admin 頁面 + Excel 匯出

---

## 目錄

1. [功能範圍](#1-功能範圍)
2. [後端 API 設計](#2-後端-api-設計)
3. [Excel 匯出格式](#3-excel-匯出格式)
4. [Admin 前端頁面設計](#4-admin-前端頁面設計)
5. [模組結構](#5-模組結構)
6. [完成檢核](#6-完成檢核)

---

## 1. 功能範圍

### 1.1 三大報表

| 報表             | 路由               | 主要使用者    | 說明                                                     |
| ---------------- | ------------------ | ------------- | -------------------------------------------------------- |
| **每日出勤總覽** | `/reports/daily`   | 管理員 / 老闆 | 指定日期全員打卡狀態，預設當日，可切換日期               |
| **月出勤報表**   | `/reports/monthly` | 管理員 / 老闆 | 每位員工當月出勤統計，含遲到/早退/缺卡/加班              |
| **薪資輔助報表** | `/reports/payroll` | 管理員        | 薪資計算所需欄位，含請假扣薪、加班類型分類，可匯出 Excel |

### 1.2 匯出功能

- 月出勤報表：匯出 Excel（員工出勤彙總）
- 薪資輔助報表：匯出 Excel（可直接交給會計）

---

## 2. 後端 API 設計

### 2.1 API Endpoint 總表

| 方法 | 路徑                             | 說明                   | 角色限制     |
| ---- | -------------------------------- | ---------------------- | ------------ |
| GET  | `/api/v1/reports/daily-overview` | 每日出勤總覽           | admin / boss |
| GET  | `/api/v1/reports/monthly`        | 月出勤報表（JSON）     | admin / boss |
| GET  | `/api/v1/reports/monthly/export` | 月出勤報表匯出 Excel   | admin / boss |
| GET  | `/api/v1/reports/payroll`        | 薪資輔助報表（JSON）   | admin / boss |
| GET  | `/api/v1/reports/payroll/export` | 薪資輔助報表匯出 Excel | admin / boss |

### 2.2 每日出勤總覽

**Query 參數：**

- `date`：日期（YYYY-MM-DD），選填，預設當日

**回應格式：**

```json
{
  "date": "2026-03-21",
  "summary": {
    "total": 10,
    "present": 7,
    "absent": 1,
    "leave": 2,
    "late": 2,
    "notClockedIn": 1
  },
  "records": [
    {
      "employeeId": "uuid",
      "empNo": "E001",
      "name": "王小明",
      "department": "業務部",
      "shift": "正常班 09:00-18:00",
      "clockIn": "2026-03-21T09:05:00+08:00",
      "clockOut": "2026-03-21T18:02:00+08:00",
      "status": "late",
      "lateMinutes": 5,
      "earlyLeaveMinutes": 0,
      "method": "gps",
      "isRemote": false,
      "anomalies": ["late"]
    }
  ]
}
```

**Status 說明：**

- `present`：正常出勤
- `late`：遲到
- `early_leave`：早退
- `absent`：曠職
- `leave`：請假
- `not_clocked`：未打卡（當日尚未打卡，非曠職）

### 2.3 月出勤報表

**Query 參數：**

- `year`：年份（必填）
- `month`：月份 1-12（必填）
- `departmentId`：部門篩選（選填）

**回應格式：**

```json
{
  "year": 2026,
  "month": 3,
  "workDays": 21,
  "records": [
    {
      "employeeId": "uuid",
      "empNo": "E001",
      "name": "王小明",
      "department": "業務部",
      "attendanceDays": 20,
      "absentDays": 1,
      "lateTimes": 2,
      "lateMinutes": 35,
      "earlyLeaveTimes": 1,
      "earlyLeaveMinutes": 20,
      "remoteDays": 3,
      "overtimeHours": 4.5,
      "totalMealAllowance": 400,
      "leaveHours": 8,
      "leaveBreakdown": [{ "leaveType": "特休", "hours": 8 }]
    }
  ]
}
```

### 2.4 薪資輔助報表

**Query 參數：**

- `year`：年份（必填）
- `month`：月份 1-12（必填）

**回應格式：**

```json
{
  "year": 2026,
  "month": 3,
  "workDays": 21,
  "records": [
    {
      "employeeId": "uuid",
      "empNo": "E001",
      "name": "王小明",
      "department": "業務部",
      "position": "業務員",
      "shouldWorkDays": 21,
      "actualWorkDays": 20,
      "lateDeductionUnits": 2,
      "unpaidLeaveHours": 0,
      "halfPayLeaveHours": 0,
      "fullPayLeaveHours": 8,
      "weekdayOvertimeHours": 2.0,
      "weekendOvertimeHours": 0,
      "holidayOvertimeHours": 0,
      "totalMealAllowance": 400,
      "remark": ""
    }
  ]
}
```

---

## 3. Excel 匯出格式

### 3.1 月出勤報表 Excel

**檔名：** `月出勤報表_2026年3月.xlsx`

| 欄位         | 說明                             |
| ------------ | -------------------------------- |
| 員工編號     | empNo                            |
| 姓名         | name                             |
| 部門         | department                       |
| 應出勤天數   | shouldWorkDays（排除週末與假日） |
| 實際出勤天數 | attendanceDays                   |
| 缺勤天數     | absentDays                       |
| 遲到次數     | lateTimes                        |
| 遲到總分鐘   | lateMinutes                      |
| 早退次數     | earlyLeaveTimes                  |
| 早退總分鐘   | earlyLeaveMinutes                |
| 外勤天數     | remoteDays                       |
| 加班時數     | overtimeHours                    |
| 誤餐費合計   | totalMealAllowance               |
| 請假時數     | leaveHours                       |

### 3.2 薪資輔助報表 Excel

**檔名：** `薪資輔助報表_2026年3月.xlsx`

| 欄位             | 說明                                    |
| ---------------- | --------------------------------------- |
| 員工編號         | empNo                                   |
| 姓名             | name                                    |
| 部門             | department                              |
| 職稱             | position                                |
| 應出勤天數       | shouldWorkDays                          |
| 實際出勤天數     | actualWorkDays                          |
| 遲到扣薪單位     | lateDeductionUnits（每 30 分鐘 1 單位） |
| 無薪假時數       | unpaidLeaveHours                        |
| 半薪假時數       | halfPayLeaveHours                       |
| 全薪假時數       | fullPayLeaveHours                       |
| 平日加班時數     | weekdayOvertimeHours                    |
| 假日加班時數     | weekendOvertimeHours                    |
| 國定假日加班時數 | holidayOvertimeHours                    |
| 誤餐費合計       | totalMealAllowance                      |
| 備註             | remark                                  |

---

## 4. Admin 前端頁面設計

### 4.1 每日出勤總覽（`/reports/daily`）

- 頂部：DatePicker（預設今日）+ 統計摘要卡片（出勤/缺勤/請假/遲到人數）
- 主體：Table，每列一位員工，欄位：員工、部門、班別、打卡時間、打卡方式、狀態
- 狀態以 Tag 顏色區分：綠色（正常）/ 橘色（遲到/早退）/ 紅色（缺卡/曠職）/ 藍色（請假）/ 灰色（未打卡）

### 4.2 月出勤報表（`/reports/monthly`）

- 頂部：Year + Month 選擇器、部門篩選、「匯出 Excel」按鈕
- 主體：Table，每列一位員工
- 數字欄位以顏色標示異常：遲到 > 3 次標紅、加班 > 20 小時標橘

### 4.3 薪資輔助報表（`/reports/payroll`）

- 頂部：Year + Month 選擇器、「匯出 Excel」按鈕（顯眼的主要按鈕）
- 主體：Table，欄位對應 Excel 格式
- 無薪假時數 > 0 以紅色標示

---

## 5. 模組結構

```
api/src/reports/
├── reports.module.ts
├── reports.controller.ts
├── reports.service.ts
└── dto/
    └── report-query.dto.ts

admin/src/
├── pages/
│   ├── DailyOverviewPage.tsx
│   ├── MonthlyReportPage.tsx
│   └── PayrollReportPage.tsx
├── api/
│   └── hooks/
│       └── useReports.ts
```

---

## 6. 完成檢核

- [ ] `GET /reports/daily-overview` 回傳正確資料
- [ ] `GET /reports/monthly` 回傳正確統計
- [ ] `GET /reports/monthly/export` 下載 Excel 正常
- [ ] `GET /reports/payroll` 回傳正確資料
- [ ] `GET /reports/payroll/export` 下載 Excel 正常
- [ ] Admin `/reports/daily` 頁面可切換日期
- [ ] Admin `/reports/monthly` 頁面可篩選部門、匯出 Excel
- [ ] Admin `/reports/payroll` 頁面可匯出 Excel
- [ ] 側邊欄新增「報表中心」群組
