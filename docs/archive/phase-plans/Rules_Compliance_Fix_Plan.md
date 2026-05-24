# 規格合規修正計畫

> **文件版本：** v1.0 ｜ 2026-03-22
> **規格來源：** `docs/specs/attendance-rules.md` v1.2
> **涵蓋範圍：** API、APP（Flutter）、Admin（React）、Seed Data、測試案例

---

## 一、背景

系統的核心競爭力在於**依據客戶的差勤規則客製化**，但目前實作與 `attendance-rules.md` 規格存在多處重大偏差。本計畫列出所有已發現的不一致，並依優先級排定修正順序。

---

## 二、問題總覽

| #   | 問題                                    | 影響範圍          | 優先級 | 狀態               |
| --- | --------------------------------------- | ----------------- | ------ | ------------------ |
| 1   | 遲到彈性時間不正確                      | API + Seed + 測試 | 🔴 高  | ✅ 已修            |
| 2   | 遲到分鐘取整方式錯誤                    | API               | 🔴 高  | ✅ 已修            |
| 3   | 遲到基準時間錯誤                        | API               | 🔴 高  | ✅ 已修            |
| 4   | 加班起算點計算錯誤                      | API               | 🔴 高  | ✅ 已修            |
| 5   | 加班上限硬編碼 4 小時                   | API               | 🔴 高  | ✅ 已修            |
| 6   | 加班時數計算使用 ceil 應為 floor        | API               | 🔴 高  | ✅ 已修            |
| 7   | 誤餐費判斷邏輯不完整                    | API               | 🔴 高  | ✅ 已修            |
| 8   | 假日加班未實作                          | API + APP + Admin | 🔴 高  | ✅ 已修            |
| 9   | 隔夜加班未實作                          | API + APP         | 🔴 高  | ✅ 已修            |
| 10  | ~~下午班邏輯~~ 已移除（業務確認不需要） | —                 | —      | ❌ 不適用          |
| 11  | 異常基數上限 16 未驗證                  | API               | 🟡 中  | ✅ 已修            |
| 12  | 早退分鐘取整方式錯誤                    | API               | 🟡 中  | ✅ 已修            |
| 13  | Seed 班別資料不符規格                   | Seed              | 🟡 中  | ✅ 已修            |
| 14  | 測試案例預期結果與規格不一致            | 測試              | 🟡 中  | ✅ 已修            |
| 15  | APP 加班計算邏輯過於簡化                | APP               | 🟡 中  | ⬜ 待修（Phase 4） |
| 16  | APP/Admin 缺少顯示欄位                  | APP + Admin       | 🟢 低  | ⬜ 待修（Phase 4） |
| 17  | Admin 缺少異常管理頁面                  | Admin             | 🟢 低  | ⬜ 待修（Phase 4） |

---

## 三、詳細問題說明與修正方案

### 🔴 高優先級（核心計算邏輯）

#### 問題 1：遲到彈性時間不正確

**現況：** Seed 班別 `flexMinutes = 0`，上班時間 `09:00`
**規格：** 上班 `09:30`，彈性 5 分鐘（≤ 09:35:00 不算遲到）

**修正位置：**

- `api/src/database/seeds/02-shifts.seed.ts`
- `api/src/attendance/anomaly-detection.service.ts`

**修正內容：**

```
Seed: startTime = '09:30', flexMinutes = 5
API: 遲到判斷須先檢查 clockIn ≤ (startTime + flexMinutes)，若是則基數 = 0
     遲到分鐘從 startTime 起算（非 startTime + flexMinutes）
```

---

#### 問題 2：遲到分鐘取整方式錯誤

**現況：** `Math.ceil(ms差 / 60000)` — 毫秒→分鐘用 ceil，秒數會多算
**規格：** 遲到分鐘 = `max(0, clockIn - 09:30:00)`，以整分鐘計

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：**

```typescript
// 改用 Math.floor 將毫秒轉分鐘
const lateMinutes = Math.floor(diffMs / 60000);
```

---

#### 問題 3：遲到基準時間錯誤

**現況：** 遲到從 `startTime + flexMinutes` 起算分鐘數
**規格：** 遲到分鐘從 `startTime`（09:30）起算，但 ≤ 09:35 基數強制歸 0

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：**

```typescript
// 分鐘從 startTime 起算
const lateMinutes = Math.floor((clockIn - startTime) / 60000);
// 基數計算
const lateUnits =
  clockIn <= startTime + flexMs ? 0 : Math.ceil(lateMinutes / 30);
```

---

#### 問題 4：加班起算點計算錯誤

**現況：** 固定 `OVERTIME_START_HOUR = 19`（即 19:00）
**規格：** 加班起算點 = 應下班時間 + 30 分鐘（晚餐時間）

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：**

```typescript
// 刪除 OVERTIME_START_HOUR 常數
// 改為動態計算：
const expectedClockOut = calculateExpectedClockOut(clockIn, shift);
const overtimeStart = expectedClockOut + 30 * 60 * 1000; // +30分鐘
```

應下班時間計算規則：
| 條件 | 應下班時間 |
|------|-----------|
| clockIn < 09:30 | clockIn + 9.5h |
| clockIn ≥ 09:30 | 固定 19:00 |

---

#### 問題 5：加班上限硬編碼 4 小時

**現況：** `Math.min(4, overtimeHours)` 硬編碼 4 小時上限
**規格：** 無上限

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：** 移除 `Math.min(4, ...)` 限制

---

#### 問題 6：加班時數取整方式

**現況：** 可能使用 `Math.ceil` 計算加班時數
**規格：** `floor(overtimeMinutes / 60)`

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：** 確保使用 `Math.floor`

---

#### 問題 7：誤餐費判斷邏輯不完整

**現況：** `MEAL_ALLOWANCE_MIN_HOURS = 2`，但僅部分實作
**規格：**

- 平日：加班 ≥ 2h → $200，每日一次
- 假日：未扣除休息的總時數 ≥ 11h → $200，每日一次

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：** 區分平日/假日誤餐費邏輯

---

#### 問題 8：假日加班未實作

**現況：** 完全未實作
**規格：**

- 總時數 = clockOut - clockIn
- 每滿 4h 扣 30min 休息
- 無上限
- rawHours ≥ 11h → 誤餐費 $200

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`（新增方法）

**修正內容：**

```typescript
calculateHolidayOvertime(clockIn: Date, clockOut: Date): {
  rawHours: number;
  breakDeductions: number;
  actualHours: number;
  mealAllowance: number;
} {
  const rawMinutes = (clockOut - clockIn) / 60000;
  const rawHours = Math.floor(rawMinutes / 60);
  const breakDeductions = Math.floor(rawHours / 4);
  const actualHours = rawHours - breakDeductions * 0.5;
  const mealAllowance = rawHours >= 11 ? 200 : 0;
  return { rawHours, breakDeductions, actualHours, mealAllowance };
}
```

---

#### 問題 9：隔夜加班未實作

**現況：** `attendance.service.ts` 的 clockOut 從不設定 `is_overnight`
**規格：** 當 clock_out 日期 > clock_in 日期 → is_overnight = true

**修正位置：**

- `api/src/attendance/attendance.service.ts`（clockOut 方法）
- `api/src/attendance/entities/attendance.entity.ts`（確認欄位存在）

**修正內容：**

```typescript
// clockOut 時判斷
attendance.isOvernight = clockOutDate > clockInDate;
```

---

### 🟡 中優先級

#### 問題 10：~~下午班邏輯~~ — 已移除

**業務確認（2026-03-22）：** 系統不需要下午班概念。下午才到的人視為遲到（或有核准的上午半天假），工時算 4 小時，未請假扣半天薪。已從程式碼、Seed、規格文件中移除所有下午班相關邏輯。

---

#### 問題 11：異常基數上限 16 未驗證

**現況：** 無上限驗證
**規格：** 單日上限 16 基數

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：**

```typescript
const totalUnits = lateUnits + earlyLeaveUnits;
const cappedUnits = Math.min(16, totalUnits);
```

---

#### 問題 12：早退分鐘取整方式錯誤

**現況：** 使用 `Math.ceil(ms / 60000)` 秒數會多算
**規格：** 早退分鐘以整分鐘計，基數用 `ceil(早退分鐘 / 30)`

**修正位置：** `api/src/attendance/anomaly-detection.service.ts`

**修正內容：** 早退分鐘先 `Math.floor` 轉整分鐘，再 `Math.ceil(/ 30)` 算基數

---

#### 問題 13：Seed 班別資料不符規格

**現況：** 固定班 09:00-18:00, flexMinutes=0
**規格：** 09:30 上班, 19:00 下班, flexMinutes=5

**修正位置：** `api/src/database/seeds/02-shifts.seed.ts`

**修正內容：**

```typescript
{
  name: '標準全天班',
  type: 'fixed',
  startTime: '09:30',
  endTime: '19:00',
  flexMinutes: 5,
}
```

---

#### 問題 14：測試案例預期結果與規格不一致

**現況：** 多個測試案例使用 08:30 上班 / 30 分鐘彈性
**規格：** 09:30 上班 / 5 分鐘彈性

**修正位置：**

- `docs/test/APP_Test_Cases.md`
- `docs/test/APP_Mobile_Device_Test_Cases.md`

**修正內容：** 將所有打卡相關測試案例的班別預期值改為 09:30/5min，重新計算預期結果

---

#### 問題 15：APP 加班計算邏輯過於簡化

**現況：** `overtime_request_form_screen.dart` 只做簡單時間差，無 floor()、無晚餐扣除、無假日扣除
**規格：** 需依班別計算加班起算點、floor 取整、假日扣休息時間

**修正位置：** `app/lib/features/requests/presentation/overtime_request_form_screen.dart`

**修正內容：** 加班時數僅做參考顯示，最終由後端計算。前端需：

1. 顯示加班起算點
2. 使用 floor() 取整
3. 區分平日/假日計算方式

---

### 🟢 低優先級（顯示與體驗）

#### 問題 16：APP/Admin 缺少顯示欄位

**APP 缺少：**

- 月報表：異常基數、加班時數、誤餐費顯示
- Model：缺少 `anomalyUnits`、`overtimeType`、`isOvernight` 欄位

**Admin 缺少：**

- DailyOverview：異常基數欄、應下班時間欄
- MonthlyReport：加班類型分類（平日/假日）
- 型別定義：缺少 `anomalyUnits`、`isOvernight`

**修正位置：**

- `app/lib/features/attendance/presentation/monthly_report_screen.dart`
- `app/lib/features/attendance/data/models/`
- `admin/src/pages/DailyOverviewPage.tsx`
- `admin/src/pages/MonthlyReportPage.tsx`
- `admin/src/api/types.ts`

---

#### 問題 17：Admin 缺少異常管理頁面

**現況：** 無獨立的異常管理頁面
**規格：** Phase 4 應包含異常管理

**修正內容：** 此為 Phase 4 範圍，暫記錄，不在本次修正

---

## 四、修正執行計畫

### 第一批：API 核心計算引擎（高優先級 1~9）

**目標：** 讓 `anomaly-detection.service.ts` 完全符合規格

| 步驟 | 工作內容                                                       | 預估影響檔案                 |
| ---- | -------------------------------------------------------------- | ---------------------------- |
| 1-1  | 重構 `calculateLateStatus()` — 彈性時間、基準時間、取整        | anomaly-detection.service.ts |
| 1-2  | 重構 `calculateEarlyLeaveStatus()` — 取整修正                  | anomaly-detection.service.ts |
| 1-3  | 新增 `calculateExpectedClockOut()` — 動態應下班時間            | anomaly-detection.service.ts |
| 1-4  | 重構 `calculateOvertimeStatus()` — 動態起算點、移除上限、floor | anomaly-detection.service.ts |
| 1-5  | 新增 `calculateHolidayOvertime()` — 假日加班完整邏輯           | anomaly-detection.service.ts |
| 1-6  | 重構 `calculateMealAllowance()` — 區分平日/假日                | anomaly-detection.service.ts |
| 1-7  | 修正 `attendance.service.ts` — 設定 is_overnight               | attendance.service.ts        |
| 1-8  | 新增異常基數上限 16 驗證                                       | anomaly-detection.service.ts |

### 第二批：Seed 資料修正（中優先級 13）

| 步驟 | 工作內容                                       | 預估影響檔案      |
| ---- | ---------------------------------------------- | ----------------- |
| 2-1  | 修正預設班別為 09:30/19:00/flex=5              | 02-shifts.seed.ts |
| 2-2  | ~~新增下午班 seed~~ — 已移除（業務確認不需要） | —                 |

### 第三批：測試案例對齊（中優先級 14）

| 步驟 | 工作內容                        | 預估影響檔案                    |
| ---- | ------------------------------- | ------------------------------- |
| 3-1  | 修正 APP 測試案例打卡相關預期值 | APP_Test_Cases.md               |
| 3-2  | 修正實機測試案例預期值          | APP_Mobile_Device_Test_Cases.md |

### 第四批：APP 前端修正（中優先級 15）

| 步驟 | 工作內容                 | 預估影響檔案                      |
| ---- | ------------------------ | --------------------------------- |
| 4-1  | 修正加班申請表單計算邏輯 | overtime_request_form_screen.dart |

### 第五批：顯示欄位補充（低優先級 16-17）

> 此批次與 Phase 4 範圍重疊，建議併入 Phase 4 一起處理，本次不執行。

---

## 五、注意事項

1. **Seed 修正後需重新 seed**：修改班別 seed 後，開發環境需重新執行 seed
2. **Migration 考量**：若 attendance entity 需新增 `is_overnight` 欄位，需建立 TypeORM migration
3. **API 回傳格式可能變動**：anomaly detection 回傳增加欄位（anomalyUnits、overtimeType 等），前端需配合調整
4. **向後相容**：現有 API 回傳的 `lateMinutes`、`overtimeHours` 等欄位保留，新增欄位為附加

---

## 六、驗收標準

修正完成後，以下邊界案例必須全數通過：

| 測試案例                      | 預期結果                                    |
| ----------------------------- | ------------------------------------------- |
| 09:30:00 上班                 | 正常，應下班 19:00                          |
| 09:35:00 上班                 | 正常（彈性），應下班 19:00                  |
| 09:35:01 上班                 | 遲到 1 基數（從 09:30 起算 5min）           |
| 10:00:01 上班                 | 遲到 2 基數（30:01min）                     |
| 08:00:00 上班                 | 正常，應下班 17:30，加班起算 18:00          |
| 19:00:00 下班（09:30 上班）   | 正常，無加班                                |
| 20:30:00 下班（09:30 上班）   | 加班 1h（從 19:30 起算 60min）              |
| 21:30:00 下班（09:30 上班）   | 加班 2h，誤餐費 $200                        |
| 13:30:00 上班（下午到，遲到） | 遲到，應下班 19:00                          |
| 假日 08:00~12:00（4h）        | rawHours=4, 扣 1 次, 實際 3.5h              |
| 假日 08:00~19:00（11h）       | rawHours=11, 扣 2 次, 實際 10h, 誤餐費 $200 |
| 01:30 隔天下班（09:30 上班）  | is_overnight=true, 加班 6h                  |
