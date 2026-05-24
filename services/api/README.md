# Attendance API

差勤管理系統後端 API，負責認證、打卡、異常偵測、請假/加班/補卡流程、報表、通知與基礎資料管理。

## 主要模組

- 認證：帳密登入、Refresh Token、LINE Login、LINE 綁定、變更密碼、解除綁定。
- 出勤：GPS / Wi-Fi / 外勤打卡、當日與月曆查詢、隔夜打卡、缺卡排程。
- 業務流程：請假、加班、補卡、簽核中心、通知中心。
- 管理與報表：公司、部門、員工、班別、假別、年資、額度、假日、報表匯出。

## 開發指令

```bash
npm ci
npm run start:dev
npm run build
npm run lint:check
npm run typecheck
npm test
npm run test:e2e
npm run migration:run
npm run seed:run
```

Swagger 在非 production 環境可由 `/api-docs` 存取。

## 主要目錄

| 路徑                 | 說明                                 |
| -------------------- | ------------------------------------ |
| `src/auth/`          | JWT、LINE Login、裝置註冊與帳號管理  |
| `src/attendance/`    | 打卡、月資料、異常判定、每日排程     |
| `src/reports/`       | 報表查詢與 Excel 匯出                |
| `src/notifications/` | LINE、FCM、Email 通知與通知紀錄      |
| `src/database/`      | TypeORM data source、migration、seed |
| `docs/spec/`         | API 專案內規格、改善計劃與追蹤文件   |

## 文件入口

- [../docs/README.md](../docs/README.md)
- [../docs/system-overview.md](../docs/system-overview.md)
- [../docs/current-state.md](../docs/current-state.md)
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) 說明單人維護版本的 GitHub CI + Auto Merge + Render Auto Deploy 流程。
- [docs/spec/improvement-plan.md](docs/spec/improvement-plan.md) API 架構審查改善計劃與進度追蹤。
- [../docs/specs/attendance-rules.md](../docs/specs/attendance-rules.md)
- [docs/PROGRESS.md](docs/PROGRESS.md) 保留詳細的實作歷程與驗證記錄。
