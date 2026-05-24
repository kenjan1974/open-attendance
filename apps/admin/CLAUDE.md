# Attendance Admin

Admin 專案只保留與後台實作直接相關的上下文；跨專案現況與規格請先看根目錄文件。

## 先看這些

- `../docs/README.md`
- `../docs/system-overview.md`
- `../docs/current-state.md`
- `admin/src/router/index.tsx`
- `admin/docs/PROGRESS.md`（詳細歷程）

## 專案定位

- React + TypeScript + Vite 管理後台。
- 目前同時包含管理功能、報表中心與員工自助服務 Web 路由。
- 路由與角色分流以 `ProtectedRoute`、`AdminRoute`、`MainLayout` 為主。

## Admin 專案規則

- 頁面不要直接呼叫 Axios，統一透過 `src/api/hooks/`。
- API 仍採 `{ success, data }` 包裝；列表可能帶 `meta`。
- `leave-balances`、`holidays` 查詢都要帶 `year`。
- Ant Design Select 在測試與自動化操作時，優先使用 `.ant-select-item-option-content`。

## 目前實作重點

- `src/pages/my/`：員工自助服務頁面。
- `src/pages/AnnualStatsPage.tsx`、`CustomRangeReportPage.tsx`：年度與自訂區間報表已存在，不要再依舊文件當成待做。
- `src/pages/EmployeesPage.tsx`：員工表單已有「免打卡員工」Switch 與列表紫色標籤，對應 API 的 `noClockRequired`。
- `docs/manual/index.html`：保留操作手冊原型。
