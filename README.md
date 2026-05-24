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

## 常用指令

```bash
npm run dev:api
npm run dev:admin
npm run test:api
npm run build:admin
npm run analyze:mobile
```

詳細啟動流程與 demo seed 會在開源清理階段補齊。
