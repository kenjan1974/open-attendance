# Attendance Admin

差勤管理系統的 React 管理後台，涵蓋基礎資料管理、簽核中心、報表中心與員工自助服務網頁入口。

## 功能範圍

- 管理端：公司設定、部門、員工、班別、假別、年資特休、假期額度、行事曆。
- 簽核與紀錄：請假、加班、補卡、簽核中心。
- 報表：每日總覽、月報表、薪資輔助、異常統計、年度統計、自訂區間。
- 員工自助：`/my/*` 路由下的請假、加班、補卡與假期餘額。

## 開發指令

```bash
npm install
npm run dev
npm run build
npm run lint
npx playwright test
```

開發預設由 Vite 啟動前端，並透過 proxy 連到本機 API。

## 主要目錄

| 路徑           | 說明                                    |
| -------------- | --------------------------------------- |
| `src/api/`     | API client、型別與 TanStack Query hooks |
| `src/pages/`   | 各頁面與 `my/` 自助服務頁面             |
| `src/layouts/` | 主版型與導覽結構                        |
| `src/router/`  | 路由與角色分流                          |
| `e2e/`         | Playwright 自動化測試                   |

## 文件入口

- [../docs/README.md](../docs/README.md)
- [../docs/system-overview.md](../docs/system-overview.md)
- [../docs/current-state.md](../docs/current-state.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) 說明單人維護版本的 GitHub CI + Auto Merge + Render Auto Deploy 流程。
- [docs/PROGRESS.md](docs/PROGRESS.md) 保留較細的 Admin 開發與測試歷程。
- [docs/manual/index.html](docs/manual/index.html) 為 HTML 操作手冊原型。
