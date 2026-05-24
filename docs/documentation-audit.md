# 文件盤點與整理結果

本文件記錄這次針對 `docs/`、各專案 `README.md`、`CLAUDE.md` 與專案內文件的整理結論，方便之後追蹤哪些內容被保留、改寫或封存。

## 判定原則

- `有效`：仍可直接作為現況或規格依據。
- `整合`：內容已整合進新的索引或現況文件。
- `封存`：保留歷史價值，但不再作為目前實作依據。
- `保留為專案內細節`：保留在子專案 `docs/`，但不再當作跨專案總覽。

## 根目錄文件處理結果

| 原始文件                                           | 判定 | 處理                                          |
| -------------------------------------------------- | ---- | --------------------------------------------- |
| `docs/README.md`                                   | 整合 | 重寫為新索引入口。                            |
| `docs/GIT-WORKFLOW.md`                             | 整合 | 依實際四個 Git 倉庫重寫。                     |
| `docs/seed-history-data.md`                        | 有效 | 移至 `docs/reference/seed-history-data.md`。  |
| `docs/specs/attendance-rules.md`                   | 有效 | 保留，繼續作為出勤規則來源。                  |
| `docs/specs/中小企業差勤管理系統_建置規劃書_v2.md` | 有效 | 保留，作為原始高層規劃。                      |
| `docs/specs/請假與補刷卡辦法_草案.md`              | 有效 | 重新命名為 `docs/specs/請假與補刷卡辦法.md`。 |
| `docs/specs/APP_Admin_Overlap_Sync_2026-03-20.md`  | 封存 | 移至 `docs/archive/`。                        |
| `docs/phase-plans/*.md`                            | 封存 | 全部移至 `docs/archive/phase-plans/`。        |

## 新增的主文件

| 文件                                             | 目的                                   |
| ------------------------------------------------ | -------------------------------------- |
| [system-overview.md](system-overview.md)         | 以實作為主整理系統結構與模組。         |
| [current-state.md](current-state.md)             | 整理已完成功能、未完成項目與重要落差。 |
| [documentation-audit.md](documentation-audit.md) | 記錄本次文件重整結果。                 |
| [archive/README.md](archive/README.md)           | 說明封存文件的使用方式。               |

## 子專案文件結論

| 文件                                  | 判定             | 處理                                    |
| ------------------------------------- | ---------------- | --------------------------------------- |
| `admin/README.md`                     | 整合             | 改寫為專案實際用途與啟動方式。          |
| `api/README.md`                       | 整合             | 改寫為專案實際模組與啟動方式。          |
| `app/README.md`                       | 整合             | 改寫為 Flutter App + Web E2E 實際用途。 |
| `admin/CLAUDE.md`                     | 整合             | 精簡為 admin 專案規則與主文件入口。     |
| `api/CLAUDE.md`                       | 整合             | 精簡為 API 規則與核心約束。             |
| `app/CLAUDE.md`                       | 整合             | 精簡為 App 規則與主文件入口。           |
| `admin/docs/PROGRESS.md`              | 保留為專案內細節 | 保留作為 Admin 詳細歷程。               |
| `api/docs/PROGRESS.md`                | 保留為專案內細節 | 保留作為 API 詳細歷程。                 |
| `app/docs/APP_Development_Plan.md`    | 保留為專案內細節 | 保留作為 Flutter 歷程與範例。           |
| `app/docs/APP_Tasks.md`               | 保留為專案內細節 | 保留作為任務履歷，不再視為跨專案現況。  |
| `app/docs/Flutter_APP_Development.md` | 保留為專案內細節 | 保留作為 Flutter 細節指南。             |
| `admin/docs/manual/index.html`        | 保留為專案內細節 | 保留為操作手冊原型。                    |

## 為何不直接刪除所有舊文件

這批 phase plan、修復計畫與專案進度檔仍有兩種價值：

- 可追溯當時的設計背景與修正決策。
- 對排查歷史行為、補齊測試案例仍有參考性。

因此本次做法是把它們移出主閱讀路線，改由 [archive/README.md](archive/README.md) 統一管理，而不是直接刪除。
