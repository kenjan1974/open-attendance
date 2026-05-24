# 差勤管理系統文件索引

本目錄已依 2026-04-19 的實作現況重新整理，主文件改以系統現況為準，歷史規劃與同步稿已移至 [archive/README.md](archive/README.md)。

`docs/test/` 保留測試材料與測試報告，不列入主閱讀路線。

## 建議閱讀順序

1. [system-overview.md](system-overview.md) 了解實際系統邊界、技術棧與模組分工。
2. [current-state.md](current-state.md) 確認目前已完成功能、延後項目與文件落差。
3. [documentation-audit.md](documentation-audit.md) 查看這次整理後哪些文件保留、整合、封存。

## 目前有效文件

| 文件                                             | 用途                                                    |
| ------------------------------------------------ | ------------------------------------------------------- |
| [system-overview.md](system-overview.md)         | 以實作為主的系統總覽，涵蓋 API、Admin、App 與外部整合。 |
| [current-state.md](current-state.md)             | 跨專案實作現況、未完成項目、已確認的文件差異。          |
| [documentation-audit.md](documentation-audit.md) | 本次文件盤點結果與新舊文件對照。                        |
| [GIT-WORKFLOW.md](GIT-WORKFLOW.md)               | 四個子專案 Git 倉庫的開發與發版流程。                   |

## 規格與參考資料

| 文件                                                                                                         | 性質     | 備註                                                                          |
| ------------------------------------------------------------------------------------------------------------ | -------- | ----------------------------------------------------------------------------- |
| [specs/attendance-rules.md](specs/attendance-rules.md)                                                       | 核心規格 | 打卡、遲到、早退、加班、隔夜與下午半天班的規則來源。                          |
| [specs/請假與補刷卡辦法.md](specs/請假與補刷卡辦法.md)                                                       | 核心規格 | 請假與補卡規則設定依據，已移除草案命名。                                      |
| [specs/leave-request-unification-plan-2026-04-30.md](specs/leave-request-unification-plan-2026-04-30.md)     | 實作規劃 | 2026-04-30 已確認的請假計算、簽核、流產假子類型與對帳修正計畫。               |
| [specs/中小企業差勤管理系統\_建置規劃書\_v2.md](specs/中小企業差勤管理系統_建置規劃書_v2.md)                 | 原始規劃 | 保留作為高層業務背景與初始架構假設。                                          |
| [reference/azure-cutover-checklist.md](reference/azure-cutover-checklist.md)                                 | 參考資料 | Azure admin/api 切站當天的執行順序、驗證項目與回滾條件。                      |
| [reference/github-actions-azure-settings-checklist.md](reference/github-actions-azure-settings-checklist.md) | 參考資料 | admin/api 在 GitHub Settings 需建立的 Azure Variables 與 Secrets 最短填寫表。 |
| [reference/seed-history-data.md](reference/seed-history-data.md)                                             | 參考資料 | 歷史 seed 資料與驗證情境說明。                                                |

## 子專案入口

| 專案  | README                                   | CLAUDE                                   | 補充                                                                                                     |
| ----- | ---------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| API   | [../api/README.md](../api/README.md)     | [../api/CLAUDE.md](../api/CLAUDE.md)     | 詳細開發歷程保留於 [../api/docs/PROGRESS.md](../api/docs/PROGRESS.md)。                                  |
| Admin | [../admin/README.md](../admin/README.md) | [../admin/CLAUDE.md](../admin/CLAUDE.md) | 操作手冊原型保留於 [../admin/docs/manual/index.html](../admin/docs/manual/index.html)。                  |
| App   | [../app/README.md](../app/README.md)     | [../app/CLAUDE.md](../app/CLAUDE.md)     | Flutter 細部歷程保留於 [../app/docs/APP_Development_Plan.md](../app/docs/APP_Development_Plan.md) 等檔。 |

## 文件使用原則

- `docs/`：跨專案有效文件與共用規格。
- `api/docs`、`admin/docs`、`app/docs`：保留專案內部細節與歷程，不再作為跨專案現況的唯一來源。
- `docs/archive/`：已完成或過時的規劃、同步與修復記錄，供追溯，不再作為目前設計依據。
