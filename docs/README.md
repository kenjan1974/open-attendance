# 差勤管理系統文件索引

本目錄保存 open-attendance monorepo 的有效規格、現況、開源規劃與操作文件。歷史規劃與過時文件保留於 `docs/archive/`，僅供追溯。

## 建議閱讀順序

1. [system-overview.md](system-overview.md) 了解系統邊界、技術棧與模組分工。
2. [current-state.md](current-state.md) 確認目前已完成功能、延後項目與文件落差。
3. [features/feature-matrix.md](features/feature-matrix.md) 查看開源前功能矩陣。
4. [getting-started/quickstart.md](getting-started/quickstart.md) 啟動本機 demo。
5. [getting-started/mobile-setup.md](getting-started/mobile-setup.md) 設定並啟動 Flutter Mobile App。
6. [roadmap/open-source-plan.md](roadmap/open-source-plan.md) 追蹤遷移、清理與開源功能增強計畫。

## 目前有效文件

| 文件 | 用途 |
| ---- | ---- |
| [system-overview.md](system-overview.md) | 以實作為主的系統總覽，涵蓋 API、Admin、Mobile 與外部整合。 |
| [current-state.md](current-state.md) | 跨專案實作現況、未完成項目、已確認的文件差異。 |
| [features/feature-matrix.md](features/feature-matrix.md) | 開源前功能矩陣與補強狀態。 |
| [getting-started/quickstart.md](getting-started/quickstart.md) | 本機啟動、demo 登入與驗證指令。 |
| [getting-started/demo-data.md](getting-started/demo-data.md) | 目前 seed 範圍與 demo data 補強目標。 |
| [getting-started/mobile-setup.md](getting-started/mobile-setup.md) | Flutter Mobile App 的本機 API、Firebase、Google、LINE、Apple 與平台啟動設定。 |
| [getting-started/screenshots.md](getting-started/screenshots.md) | 開源 README 與文件截圖清單。 |
| [security/configuration.md](security/configuration.md) | 開源設定與敏感資訊清理清單。 |
| [documentation-audit.md](documentation-audit.md) | 文件盤點結果與新舊文件對照。 |
| [GIT-WORKFLOW.md](GIT-WORKFLOW.md) | Git 開發與發版流程；仍需依 monorepo 再整理。 |

## 規格與參考資料

| 文件 | 性質 | 備註 |
| ---- | ---- | ---- |
| [specs/attendance-rules.md](specs/attendance-rules.md) | 核心規格 | 打卡、遲到、早退、加班、隔夜與下午半天班的規則來源。 |
| [specs/請假與補刷卡辦法.md](specs/請假與補刷卡辦法.md) | 核心規格 | 請假與補卡規則設定依據。 |
| [specs/leave-request-unification-plan-2026-04-30.md](specs/leave-request-unification-plan-2026-04-30.md) | 實作規劃 | 請假計算、簽核、流產假子類型與對帳修正計畫。 |
| [reference/github-actions-azure-settings-checklist.md](reference/github-actions-azure-settings-checklist.md) | 參考資料 | admin/api 在 GitHub Settings 需建立的 Azure Variables 與 Secrets 最短填寫表。 |
| [reference/seed-history-data.md](reference/seed-history-data.md) | 參考資料 | 歷史 seed 資料與驗證情境說明。 |

## 子專案入口

| 專案 | 路徑 | 用途 |
| ---- | ---- | ---- |
| API | [../services/api](../services/api) | NestJS API、排程、通知、商業規則與資料存取。 |
| Admin | [../apps/admin](../apps/admin) | React 管理後台與員工自助 Web。 |
| Mobile | [../apps/mobile](../apps/mobile) | Flutter 員工 App。 |

## 文件使用原則

- `docs/`：跨專案有效文件、開源規劃與共用規格。
- `apps/*/docs`、`services/*/docs`：保留子專案細節與歷程，不作為跨專案唯一現況來源。
- `docs/archive/`：已完成或過時的規劃、同步與修復記錄，供追溯，不作為目前設計依據。
