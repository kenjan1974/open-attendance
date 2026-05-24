# open-attendance

面向台灣中小企業的開源差勤管理系統。系統涵蓋打卡、請假、加班、補卡、簽核、異常與差勤報表，並提供薪資計算所需資料匯出。

> 目前仍是開源前整理中的私有 monorepo。第一階段目標是完成遷移、清理、文件與 demo 啟動能力，尚未正式公開。

## 專案結構

```text
apps/admin      React 管理後台與員工自助 Web
apps/mobile     Flutter 員工 App
services/api    NestJS API、排程、通知與商業規則
docs            規格、Roadmap、部署與操作文件
scripts         monorepo 輔助腳本
```

## Quickstart

最短啟動路徑使用 Docker Compose：

```bash
docker compose up postgres api admin
```

啟動後可開啟：

- Admin: http://localhost:5173
- API: http://localhost:3000/api/v1

Demo 管理員帳號：

```text
員工編號：ADMIN001
密碼：Admin@1234
```

完整流程請見 [Quickstart](docs/getting-started/quickstart.md)，demo seed 範圍請見 [Demo Data](docs/getting-started/demo-data.md)。

## 常用指令

```bash
npm run dev:api
npm run dev:admin
npm run test:api
npm run build:admin
npm run analyze:mobile
./scripts/check-open-source-clean.sh
```

## 開源狀態

- 遷移記錄：[Migration Log](docs/roadmap/migration-log.md)
- 開源計畫：[Open Source Plan](docs/roadmap/open-source-plan.md)
- 功能差距：[Open Source Feature Gap](docs/roadmap/open-source-feature-gap.md)
- 敏感設定清單：[Configuration And Secret Hygiene](docs/security/configuration.md)
