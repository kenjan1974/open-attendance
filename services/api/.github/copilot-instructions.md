# Attendance API — Copilot Instructions

> 主文件入口：`/home/jinx/projects/attendance/docs/README.md`
> 系統現況：`/home/jinx/projects/attendance/docs/current-state.md`
> 打卡規則：`/home/jinx/projects/attendance/docs/specs/attendance-rules.md`

## 專案概述

**中小企業差勤管理系統**後端 API（NestJS）。目標：20 人以下企業。
功能：手機 GPS 打卡、LINE OAuth 登入、請假/加班/補卡簽核、異常偵測、報表匯出。

## 專案定位

- NestJS 後端，已掛載 auth、attendance、approval、notifications、reports、anomaly 與基礎資料模組。
- 目前現況不要再以舊 phase 文件判定，請直接對照 `src/app.module.ts` 與根目錄現況文件。

## 技術棧

| 項目     | 技術                                                    |
| -------- | ------------------------------------------------------- |
| Runtime  | Node.js 20 + NestJS 11                                  |
| 語言     | TypeScript 5                                            |
| 資料庫   | PostgreSQL（Supabase 托管）                             |
| ORM      | TypeORM 0.3（`synchronize: false`，手動管理 migration） |
| 認證     | JWT（access 24h / refresh 7d）+ LINE OAuth 2.0          |
| 推播     | LINE Messaging API（主）+ FCM（備援）                   |
| 排程     | `@nestjs/schedule` Cron Jobs                            |
| Queue    | Bull + Redis                                            |
| 部署     | Render                                                  |
| API 文件 | Swagger（`/api-docs`，僅非 production）                 |

## 目前要注意的現況

- `attendance/monthly` 已有 `summary`、打卡方式與工時欄位。
- 程式碼仍保留下午半天班規則，請以規格與實作為準，不要依封存修正計畫判斷它已移除。
- 可確認的排程主流程是 23:30 缺卡處理；若新增提醒型排程，需同步更新根目錄現況文件。

## API 回傳格式（統一規範）

```typescript
// 成功（單筆）
{ success: true, data: T }

// 成功（列表）
{ success: true, data: T[], meta: { total, page, limit } }

// 失敗
{ success: false, error: '錯誤訊息', statusCode: 4xx/5xx }
```

## 開發規範

- **API 路由前綴**：所有路由以 `api/v1` 開頭
- **Dev 身份驗證**：Phase 1 使用 `x-employee-id` HTTP Header 模擬身份（`DevAuthGuard`）
- **Swagger**：每個 Controller / DTO 加 `@ApiTags`、`@ApiOperation`、`@ApiResponse`
- **Entity**：TypeORM decorator 對應資料表，`synchronize: false`
- **DTO**：`class-validator` 做 Request 驗證，`whitelist: true`，`transform: true`
- **軟刪除**：員工等核心資料用 `status` 欄位（`active`/`inactive`/`terminated`），不實際刪除
- **測試**：Unit + Integration（最低 80% 覆蓋率）
- **Commit 格式**：Conventional Commits，**description 和 body 必須使用繁體中文**
  ```
  feat(employees): 新增員工模組，含分頁搜尋與停用保護
  ```

## 核心資料表

| 資料表                  | 說明                                                               |
| ----------------------- | ------------------------------------------------------------------ |
| `company_settings`      | 公司設定（GPS 圍欄、LINE 設定）                                    |
| `departments`           | 部門，含 manager_id                                                |
| `employees`             | 員工，含 role(admin/manager/employee), line_user_id, password_hash |
| `shifts`                | 班別（上下班時間、彈性分鐘）                                       |
| `leave_types`           | 假別設定                                                           |
| `leave_seniority_rules` | 年資假別規則                                                       |
| `leave_balances`        | 假期餘額                                                           |
| `holidays`              | 行事曆（國定假日、補班）                                           |
| `attendance`            | 打卡紀錄（clock_in/out, GPS, method）                              |
| `leave_requests`        | 請假單                                                             |
| `overtime_requests`     | 加班單                                                             |
| `makeup_requests`       | 補卡單                                                             |
| `anomaly_records`       | 異常紀錄（遲到/缺卡/曠職/GPS 異常）                                |
| `line_auth_tokens`      | LINE OAuth Token（加密儲存）                                       |

## 完成任務後必做

1. 先檢查是否需要更新 `/home/jinx/projects/attendance/docs/current-state.md` 或 `/home/jinx/projects/attendance/docs/documentation-audit.md`
2. 若是 API 專案限定細節，再補充到 `api/docs/PROGRESS.md`
3. 若有重要架構決策，再補充進 API 專案自己的歷程文件

不需要使用者提醒，這是每次完成工作後的標準結尾步驟。
