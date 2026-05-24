# Attendance Admin — Copilot Instructions

> 主文件入口：`/home/jinx/projects/attendance/docs/README.md`
> 系統現況：`/home/jinx/projects/attendance/docs/current-state.md`
> 後端 API 上下文：`/home/jinx/projects/attendance/api/.github/copilot-instructions.md`

## 專案概述

**中小企業差勤管理系統**管理後台（React SPA）。目標使用者：人事、主管。
功能：員工/部門管理、出勤總覽、異常儀表板、請假/加班簽核、報表匯出（Excel）。

## 專案定位

- React 管理後台，已同時包含管理功能、報表中心與員工自助服務路由。
- 路由與角色分流以 `src/router/index.tsx`、`ProtectedRoute`、`AdminRoute`、`MainLayout` 為主。

## 技術棧

| 項目         | 技術                      |
| ------------ | ------------------------- |
| 框架         | React 19 + TypeScript     |
| 建置         | Vite                      |
| UI 元件      | Ant Design 6              |
| 路由         | React Router DOM 7        |
| 狀態管理     | Zustand                   |
| 資料請求     | TanStack Query v5 + Axios |
| 日期         | Day.js                    |
| API Base URL | `/api/v1`（proxy 至後端） |

## 目前要注意的現況

- `src/pages/my/` 已是正式功能，不是規劃稿。
- 年度統計與自訂區間報表頁已存在。
- `admin/docs/PROGRESS.md` 保留細部歷程，但跨專案現況請先看根目錄文件。

## UI 設計規範

- 所有頁面 UI 以 `.pencil-ref/` 目錄下的設計稿為準（React + TypeScript 格式），忠實還原版面、色彩與互動邏輯
- 使用 Ant Design 6 元件，不自行重造
- 表單用 Ant Design Form + Drawer（側抽屜），不用獨立頁面
- 列表用 Ant Design Table，含分頁、搜尋欄、篩選

## API 串接規範

- 所有 API 呼叫透過 `src/api/` 下的 hooks（TanStack Query）封裝，頁面元件不直接呼叫 Axios
- Phase 1 後端以 `x-employee-id` Header 模擬身份，開發時需在 Axios 攔截器自動附加
- API 回傳格式：`{ success: true, data: T }` 或 `{ success: true, data: T[], meta: { total, page, limit } }`

### ⚠️ API 特殊注意事項

| API                                   | 注意                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `GET /leave-balances`                 | `year` 為**必填** query 參數，不帶回傳 400。頁面初始化需預設 `year=當年`，切換年度時重新 query |
| `GET /holidays`                       | `year` 為必填 query 參數（同上）                                                               |
| `POST /leave-seniority-rules/preview` | 參數名稱為 `months`（非 `seniorityMonths`）                                                    |

## 開發規範

- **TypeScript 嚴格模式**：所有 API 回應需有對應型別，禁止 `any`
- **元件**：Function component + hooks，禁止 class component
- **狀態**：伺服器狀態用 TanStack Query，UI 全域狀態用 Zustand，本地狀態用 `useState`
- **Commit 格式**：Conventional Commits，**description 和 body 必須使用繁體中文**
  ```
  feat(employees): 新增員工管理頁面，含搜尋篩選與 Drawer 表單
  fix(holidays): 修正刪除假日後 Tab 未重新整理的問題
  ```

## 開發指令

```bash
npm run dev      # 啟動開發伺服器（port 5173）
npm run build    # 建置生產版本
npm run lint     # 執行 ESLint
npm run preview  # 預覽生產版本
```

## 完成任務後必做

1. 先檢查是否需要更新 `/home/jinx/projects/attendance/docs/current-state.md` 或 `/home/jinx/projects/attendance/docs/documentation-audit.md`
2. 若是 Admin 專案限定細節，再補充到 `admin/docs/PROGRESS.md`
