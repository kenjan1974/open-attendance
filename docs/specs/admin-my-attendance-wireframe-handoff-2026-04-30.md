# Admin 個人出勤與月報表 Wireframe / Handoff

建立日期：2026-04-30

狀態：Ready for implementation

關聯文件：

- [attendance-rules.md](attendance-rules.md)
- [leave-request-unification-plan-2026-04-30.md](leave-request-unification-plan-2026-04-30.md)
- [admin/src/router/index.tsx](../../admin/src/router/index.tsx)
- [admin/src/layouts/MainLayout.tsx](../../admin/src/layouts/MainLayout.tsx)
- [admin/src/pages/ProfilePage.tsx](../../admin/src/pages/ProfilePage.tsx)
- [api/src/attendance/attendance.controller.ts](../../api/src/attendance/attendance.controller.ts)
- [api/src/attendance/attendance-query.service.ts](../../api/src/attendance/attendance-query.service.ts)
- [app/lib/features/attendance/presentation/attendance_calendar_screen.dart](../../app/lib/features/attendance/presentation/attendance_calendar_screen.dart)
- [app/lib/features/attendance/presentation/monthly_report_screen.dart](../../app/lib/features/attendance/presentation/monthly_report_screen.dart)
- [app/lib/features/profile/presentation/profile_screen.dart](../../app/lib/features/profile/presentation/profile_screen.dart)

## 1. 目標

在 Admin 員工自助服務區新增兩個頁面：

1. `/my/attendance`：個人出勤紀錄主頁。
2. `/my/attendance/report`：個人月出勤報表頁。

此功能應承接 App 已有能力，但 Web 要做得更適合桌機閱讀與長時間查閱：

- 資訊密度更高。
- 導覽更清楚。
- 同一頁能同時看到摘要、日期分布與細節。
- 從個人設定能快速回到月報表。

## 2. 範圍與決策

### 2.1 第一版包含

- 員工從側欄進入「我的出勤」。
- 在 `/my/attendance` 檢視當月出勤分布、今日狀態、單日明細。
- 從 `/my/attendance` drill-down 到 `/my/attendance/report` 檢視月報表。
- 從個人設定進入 `/my/attendance/report`。
- 老闆與免打卡員工保留入口，但不顯示任何出勤統計。

### 2.2 第一版不包含

- Excel / PDF 匯出。
- 列印版面。
- 主管代查其他員工。
- 自訂區間報表。
- 趨勢圖、排名圖、跨月比較圖。

### 2.3 已確認規則

- 目前月份與今日日期以 server date 為準，來源優先使用 `GET /attendance/today` 回傳的 `date`。
- 月份往後切換不得超過 server current month。
- `role = 99` 或 `noClockRequired = true` 視為 `isClockExempt`。
- `isClockExempt` 使用者：
  - 不顯示 KPI cards。
  - 不顯示月曆異常標記。
  - 不顯示月報表統計摘要。
  - 改顯示 exemption 說明卡與導向其他自助服務的捷徑。

## 3. 資料來源

### 3.1 API

- `GET /attendance/today`
  - 用途：server today、今日打卡狀態、Profile / Attendance 頁的當日卡片。
- `GET /attendance/monthly?year=YYYY&month=M`
  - 用途：月摘要、日曆標記、每日明細、請假/加班/補卡關聯資訊。
- `GET /auth/me`
  - 用途：`role`、`noClockRequired`、姓名、部門、班別。

### 3.2 前端型別補強

Admin 前端需補齊以下型別：

- `MeResponse.noClockRequired`
- `TodayAttendance`
- `MonthlyAttendance`
- `MonthlyAttendanceSummary`
- `AttendanceRecord`
- `DayLeaveInfo`
- `DayOvertimeInfo`
- `DayMakeupInfo`

### 3.3 前端衍生值

- `isClockExempt = me.role === 99 || me.noClockRequired === true`
- `serverToday = todayAttendance.date`
- `activeYear` / `activeMonth`
- `selectedDate`
- `isCurrentMonth = activeYear/activeMonth === serverToday.year/serverToday.month`

## 4. 路由與 URL 策略

### 4.1 Route

- `/my/attendance`
- `/my/attendance/report`

### 4.2 Query Params

建議使用 query params 保存頁面狀態，避免 refresh 後遺失上下文。

#### `/my/attendance`

- `year`
- `month`
- `date`（optional，表示目前選定日期）

範例：

- `/my/attendance?year=2026&month=4`
- `/my/attendance?year=2026&month=4&date=2026-04-16`

#### `/my/attendance/report`

- `year`
- `month`

範例：

- `/my/attendance/report?year=2026&month=4`

### 4.3 頁面間導覽

- 側欄「我的出勤」 -> `/my/attendance`
- `/my/attendance` 右上 CTA「查看月報表」 -> `/my/attendance/report?year=...&month=...`
- `ProfilePage` 快捷入口「月出勤報表」 -> `/my/attendance/report`
- `/my/attendance/report` 次級返回入口「回到出勤紀錄」 -> `/my/attendance?year=...&month=...`

## 5. 使用者流程

### 5.1 一般員工

1. 從側欄點「我的出勤」。
2. 預設看到 server current month 的摘要與月曆。
3. 點選某一天，右側明細區更新。
4. 點「查看月報表」，進入同月份月報表頁。
5. 若從個人設定進入，直接開啟當月月報表。

### 5.2 老闆 / 免打卡員工

1. 可看到「我的出勤」入口。
2. 頁面進入後顯示 exemption 說明卡。
3. 不顯示統計、異常數字、月報表摘要表格。
4. 頁面提供導向請假、加班、補卡等自助服務捷徑。

## 6. `/my/attendance` Wireframe

### 6.1 設計定位

這頁不是單純把 App 月曆頁搬到 Web，而是做成「個人差勤工作台」：

- 上方先回答「今天如何、這個月如何」。
- 中段再回答「哪一天有問題」。
- 右側或下段最後回答「這一天發生了什麼」。

### 6.2 Desktop Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Header                                                                      │
│ 我的出勤                                    [重新整理] [查看月報表]          │
│ 副標：查看每日打卡、請假、加班與補卡關聯資訊                                  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Identity Strip                                                               │
│ [姓名 / 工號] [部門] [班別] [角色 Tag] [若 exempt 顯示：免打卡身分 Tag]       │
├──────────────────────────────────────────────────────────────────────────────┤
│ Today + Month Summary Row                                                    │
│ ┌──────────────────────┐  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐      │
│ │ 今日狀態卡           │  │出勤天│ │遲到  │ │早退  │ │請假時│ │加班時│      │
│ │ 日期 / 上下班 / 狀態 │  │      │ │      │ │      │ │      │ │      │      │
│ │ 今日提醒文案         │  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘      │
│ └──────────────────────┘  ┌──────┐                                          │
│                            │外勤天│                                          │
│                            └──────┘                                          │
├──────────────────────────────────────────────────────────────────────────────┤
│ Main Content                                                                 │
│ ┌──────────────────────────────────────┐ ┌──────────────────────────────────┐ │
│ │ 月曆卡                               │ │ 單日明細卡                        │ │
│ │ [<] 2026 年 4 月 [>]                 │ │ 2026-04-16 週四                   │ │
│ │ 圖例：正常 遲到 早退 缺席 外勤 請假   │ │ 狀態 Tag / 是否外勤               │ │
│ │                                      │ │                                  │ │
│ │  日曆格顯示：                        │ │ 打卡摘要                           │ │
│ │  - 狀態點                           │ │ 上班時間 / 下班時間 / 打卡方式     │ │
│ │  - 外勤角標                         │ │ 遲到分 / 早退分 / 工時             │ │
│ │  - 請假 / 補卡 / 加班小圖示         │ │                                  │ │
│ │                                      │ │ 關聯紀錄                           │ │
│ │                                      │ │ - 請假卡片列表                     │ │
│ │                                      │ │ - 加班卡片列表                     │ │
│ │                                      │ │ - 補卡卡片列表                     │ │
│ └──────────────────────────────────────┘ │                                  │ │
│                                          │ Footer CTA: 查看本月月報表        │ │
│                                          └──────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 6.3 Exempt Desktop Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Header                                                                      │
│ 我的出勤                                              [前往請假] [前往加班] │
├──────────────────────────────────────────────────────────────────────────────┤
│ Exempt Hero                                                                  │
│ [免打卡身分圖示] 您目前不納入差勤統計                                         │
│ 說明：老闆或免打卡員工不顯示出勤統計、異常判定與月報表數字。                  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Quick Actions                                                                │
│ [我的請假] [我的加班] [我的補卡] [假期餘額]                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 6.4 Tablet / Mobile Wireframe

```text
┌──────────────────────────────┐
│ 我的出勤    [月報表] [刷新]  │
├──────────────────────────────┤
│ 今日狀態卡                   │
├──────────────────────────────┤
│ KPI 橫向捲動卡列             │
├──────────────────────────────┤
│ 月曆卡                       │
│ [<] 2026/04 [>]              │
│ 圖例                         │
│ Calendar                     │
├──────────────────────────────┤
│ 單日明細卡                   │
│ 打卡摘要                     │
│ 請假 / 加班 / 補卡           │
└──────────────────────────────┘
```

### 6.5 區塊說明

#### A. Header

- 標題：`我的出勤`
- 副標：`查看每日打卡、請假、加班與補卡關聯資訊`
- 右側操作：
  - `重新整理`
  - `查看月報表`

#### B. Identity Strip

- 顯示姓名、工號、部門、班別、角色。
- 若 `isClockExempt`，加上醒目的狀態 Tag。
- 目的是讓使用者知道目前頁面資料是「自己的」，不是報表中心。

#### C. 今日狀態卡

資料來源：`GET /attendance/today`

內容：

- 日期
- 上班時間
- 下班時間
- 打卡方式
- 狀態 Tag
- 提醒文案

提醒文案規則：

- 未打卡：`今天尚未完成打卡。`
- 已上班未下班：`今天已上班，尚未完成下班打卡。`
- 正常：`今天出勤狀態正常。`
- 遲到 / 早退 / 缺卡：顯示對應提醒。

#### D. KPI Cards

資料來源：`monthly.summary`

欄位：

- 出勤天數
- 遲到次數
- 早退次數
- 請假時數
- 加班時數
- 外勤天數

視覺原則：

- 遲到、早退用暖色。
- 請假用藍色。
- 加班用青綠或橘色，不與警告色混淆。
- 外勤天數做成較中性輔助指標。

#### E. 月曆卡

建議用 Ant Design `Calendar` 自訂 `cellRender`。

每格資訊規則：

- 正常：綠點。
- 遲到：黃點。
- 早退：橘點。
- 缺席 / 缺卡：紅點。
- 外勤：右上角小角標或小徽記。
- 有請假：左下角小藍標。
- 有補卡：小筆圖示。
- 有加班：小閃電圖示。

互動：

- 點選日期後，右側單日明細更新。
- 切換月份時更新 query params 並 refetch。
- `next month` 在 current month disabled。

#### F. 單日明細卡

資料優先順序：

- `records.find(date === selectedDate)`
- `allLeaves.filter(startDate <= selectedDate <= endDate)`
- `allOvertimes.filter(date === selectedDate)`
- `allMakeups.filter(date === selectedDate)`

區塊：

1. 日期標頭
2. 狀態摘要列
3. 打卡資訊
4. 關聯申請資訊
5. 底部 CTA

打卡資訊欄位：

- 上班 / 下班時間
- 打卡方式
- 是否外勤
- 工時
- 遲到分鐘
- 早退分鐘

關聯資訊卡：

- 請假：顯示假別、時數、狀態、起訖日。
- 加班：顯示時段、時數、類型、狀態。
- 補卡：顯示補卡時間、類型、狀態。

### 6.6 狀態規則

#### Loading

- Header 與頁面骨架先顯示。
- Today card / KPI / Calendar / Detail panel 使用 skeleton。

#### Error

- `Alert` 顯示：`出勤資料載入失敗，請稍後再試。`
- 提供 `重新整理` 按鈕。

#### Empty

- 有月份資料但 `records` 為空：
  - KPI 顯示 0。
  - 月曆不顯示 marker。
  - 明細區顯示 `本月尚無出勤紀錄`。

#### No selected date

- 預設選定 `serverToday`；若 `serverToday` 不在目前 month，選擇該月 1 日或當月第一筆 record。

## 7. `/my/attendance/report` Wireframe

### 7.1 設計定位

這頁是「月報表」，不是一般報表中心的縮小版。重點是：

- 讓個人快速理解這個月整體表現。
- 可掃描每天紀錄。
- 可從表格快速看出哪幾天是例外。

### 7.2 Desktop Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Header                                                                      │
│ 月出勤報表                                [回到出勤紀錄] [重新整理]          │
│ 副標：2026 年 4 月個人出勤摘要                                                │
├──────────────────────────────────────────────────────────────────────────────┤
│ Month Toolbar                                                                │
│ [< 上月]  2026 年 4 月  [下月 > disabled if current]                         │
│ 說明文字：本月應出勤 X 天 / 已計算至 2026-04-30                               │
├──────────────────────────────────────────────────────────────────────────────┤
│ Summary Zone                                                                 │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                        │
│ │出勤天│ │遲到次│ │早退次│ │請假時│ │加班時│ │外勤天│                        │
│ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘ └──────┘                        │
├──────────────────────────────────────────────────────────────────────────────┤
│ Snapshot Row                                                                 │
│ ┌────────────────────────────────────┐ ┌──────────────────────────────────┐ │
│ │ 本月摘要卡                         │ │ 本月提醒卡                       │ │
│ │ - 主要狀態                         │ │ - 若有遲到/早退/缺卡，顯示提醒    │ │
│ │ - 出勤率                           │ │ - 若全月正常，顯示正向文案        │ │
│ │ - 最後更新日                       │ │ - 若有請假/加班，顯示重點         │ │
│ └────────────────────────────────────┘ └──────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────────────────┤
│ Daily Table                                                                  │
│ 日期 | 週 | 上班 | 下班 | 狀態 | 遲到 | 早退 | 請假 | 加班 | 外勤 | 備註   │
│------------------------------------------------------------------------------│
│ 04/01 | 三 | 09:01 | 18:02 | 正常 | -  | -  | -  | -  | 否 | -             │
│ 04/02 | 四 | 09:15 | 18:00 | 遲到 | 15 | -  | -  | -  | 否 | -             │
│ 04/03 | 五 | -     | -     | 請假 | -  | -  | 8h | -  | 否 | 特休          │
│ ...                                                                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 7.3 Exempt Desktop Wireframe

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ 月出勤報表                                    [回到出勤紀錄]                │
├──────────────────────────────────────────────────────────────────────────────┤
│ [免打卡身分圖示] 此身分不顯示月出勤統計與每日出勤報表。                      │
│ 說明：如需查詢請假、加班、補卡，請至自助服務各功能頁。                        │
├──────────────────────────────────────────────────────────────────────────────┤
│ Quick Actions                                                                │
│ [我的請假] [我的加班] [我的補卡] [假期餘額]                                   │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 7.4 Tablet / Mobile Wireframe

```text
┌──────────────────────────────┐
│ 月出勤報表 [回到出勤]        │
├──────────────────────────────┤
│ [<] 2026/04 [>]              │
│ 本月應出勤 X 天              │
├──────────────────────────────┤
│ KPI 卡列                     │
├──────────────────────────────┤
│ 本月摘要卡                   │
├──────────────────────────────┤
│ 每日明細表 / 卡片列表        │
└──────────────────────────────┘
```

### 7.5 區塊說明

#### A. Header + Toolbar

- 標題：`月出勤報表`
- 左側或上方返回：`回到出勤紀錄`
- 月份切換按鈕與目前年月。
- 顯示計算基準文字：`已計算至 YYYY-MM-DD`。

#### B. Summary Cards

與 `/my/attendance` 同一組指標，但版面可以更大、更一致。

#### C. Snapshot Card

使用現有 summary 與 records 做前端衍生，不需新增 API。

建議內容：

- 出勤率：`attendanceDays / workDays`
- 異常天數：遲到、早退、缺卡總計
- 最近一次有紀錄日期
- 主要觀察：
  - 若皆正常：`本月目前出勤穩定。`
  - 若遲到 > 0：`本月已有 X 次遲到。`
  - 若請假時數 > 0：`本月請假 Y 小時。`

#### D. Daily Table

建議欄位：

- 日期
- 星期
- 上班
- 下班
- 狀態
- 遲到分
- 早退分
- 請假
- 加班
- 外勤
- 備註

欄位映射：

- 日期：`record.date`
- 上下班：`record.clockIn` / `record.clockOut`
- 狀態：`record.status`
- 遲到 / 早退：`record.lateMinutes` / `record.earlyLeaveMinutes`
- 請假：`record.leaves` 聚合為文字
- 加班：`record.overtimeHours`
- 外勤：`record.isRemote`
- 備註：缺卡、請假假別摘要或補卡提示

表格互動：

- 預設依日期升冪。
- 不做 server pagination。
- 桌機顯示完整 table，窄螢幕可退化為 card list。

### 7.6 狀態規則

#### Loading

- Header 與 month toolbar 先顯示。
- Summary 與 table 顯示 skeleton。

#### Empty

- 當月沒有 `records`：
  - Summary 為 0。
  - Snapshot 顯示 `本月尚無出勤紀錄`。
  - Table 使用 empty state。

#### Error

- 顯示全頁 `Alert` + `重新整理`。

## 8. 與 App 的差異化設計

Web 不應只是 App 放大版，需明確比 App 更適合桌機：

1. `/my/attendance` 把「今日狀態 + 月曆 + 單日詳情」集中在同頁，不用來回跳頁。
2. `/my/attendance/report` 用 table 取代 App 的長列表，更適合掃描整月。
3. 將「自己的身份資訊」固定出現在頁首，避免與管理報表混淆。
4. Exempt 狀態做成清楚的資訊卡，而不是把數字全部顯示 0 造成誤解。
5. Drill-down 路徑明確：出勤紀錄 -> 月報表；Profile -> 月報表。

## 9. 建議元件拆分

### 9.1 Hook

- `admin/src/api/hooks/useAttendance.ts`
  - `useTodayAttendance()`
  - `useMonthlyAttendance(year, month)`

### 9.2 頁面

- `admin/src/pages/my/MyAttendancePage.tsx`
- `admin/src/pages/my/MyAttendanceReportPage.tsx`

### 9.3 可選共用元件

- `admin/src/pages/my/components/ClockExemptBanner.tsx`
- `admin/src/pages/my/components/AttendanceIdentityStrip.tsx`
- `admin/src/pages/my/components/AttendanceSummaryCards.tsx`
- `admin/src/pages/my/components/AttendanceCalendarCard.tsx`
- `admin/src/pages/my/components/AttendanceDayDetailCard.tsx`
- `admin/src/pages/my/components/AttendanceSnapshotCard.tsx`

### 9.4 既有檔案需調整

- `admin/src/router/index.tsx`
- `admin/src/layouts/MainLayout.tsx`
- `admin/src/pages/ProfilePage.tsx`
- `admin/src/api/types.ts`
- `admin/src/lib/authContext.ts`

## 10. 實作順序建議

1. 補 `types.ts` 與 `MeResponse.noClockRequired`。
2. 在 `authContext.ts` 補 `isClockExempt`。
3. 新增 `useAttendance.ts`。
4. 先做 `/my/attendance/report` 的資料流與 table，因為資料結構較單純。
5. 再做 `/my/attendance` 的月曆 + 單日 detail panel。
6. 補 Sidebar 與 Profile 入口。
7. 補 E2E。

## 11. 驗收清單

### 11.1 功能

- 一般員工可在側欄看到「我的出勤」。
- `/my/attendance` 可顯示 today card、KPI、月曆與單日明細。
- 點日期後單日明細會更新。
- 點「查看月報表」會帶著同月份進入 `/my/attendance/report`。
- `ProfilePage` 可直接進入月出勤報表。
- 月份往後切換不超過 server current month。

### 11.2 Exempt 規則

- 老闆與 `noClockRequired=true` 員工不顯示 KPI。
- 老闆與 `noClockRequired=true` 員工不顯示月報表統計與 daily table。
- 兩者仍可看到說明卡與其他自助服務捷徑。

### 11.3 驗證指令

- `cd /Users/jinx/projects/attendance/admin && npm run lint`
- `cd /Users/jinx/projects/attendance/admin && npm run build`
- `cd /Users/jinx/projects/attendance/admin && npx playwright test e2e/08-my-portal.spec.ts --grep "TC-A-MY-21|TC-A-MY-22|TC-A-MY-23|TC-A-MY-24"`

## 12. 建議測試案例命名

- `TC-A-MY-21: 一般員工可開啟我的出勤頁並看到當月摘要`
- `TC-A-MY-22: 從我的出勤頁可進入同月份月出勤報表`
- `TC-A-MY-23: 從個人設定可進入月出勤報表`
- `TC-A-MY-24: 免打卡員工不顯示出勤統計`

## 13. 實作注意事項

1. 不要把這組頁面塞進既有 `/reports/*`。這是自助服務，不是管理報表。
2. 不要把 exempt 使用者的數字硬顯示為 `0`。要明確顯示 `不納入統計`。
3. 若 `ProfilePage` 沒有 server current month，可允許不帶 query 進入 `/my/attendance/report`，由頁面自行用 `today` API 正規化月份。
4. 月曆 cell 的資訊量不能過多，優先順序應為：狀態 > 外勤 > 關聯申請提示。
5. 桌機版以雙欄資訊密度為主，窄螢幕再退化為單欄，不要反過來做成單欄後硬撐桌機。

## 14. 交付結論

本文件已把 `/my/attendance` 與 `/my/attendance/report` 細化到可直接開工的 wireframe 等級，並將：

- 頁面資訊架構
- URL 與狀態保存策略
- 區塊拆解
- API 對應
- exemption 規則
- 元件拆分
- 測試入口

全部定義完成。

後續實作可直接依本文件開發，不需再回頭重做頁面結構設計。
