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

## 文件閱讀路線

- 只想跑起 API、Admin 與資料庫：[Quickstart](docs/getting-started/quickstart.md)。
- 想理解 demo 帳號與 seed 範圍：[Demo Data](docs/getting-started/demo-data.md)。
- 要跑 Flutter Mobile App：[Mobile Setup Guide](docs/getting-started/mobile-setup.md)。
- 要接正式服務或私有設定：[Configuration And Secret Hygiene](docs/security/configuration.md)。
- 要設定 CI/CD 或 Azure 部署：[GitHub Actions / Azure Settings Checklist](docs/reference/github-actions-azure-settings-checklist.md)、[Azure Cutover Checklist](docs/reference/azure-cutover-checklist.md)。詳細部署操作請見 `services/api/docs/` 與 `apps/admin/docs/`。
- 要理解系統能力、架構與 Roadmap：[Docs Index](docs/README.md)、[System Overview](docs/system-overview.md)、[Feature Matrix](docs/features/feature-matrix.md)。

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
