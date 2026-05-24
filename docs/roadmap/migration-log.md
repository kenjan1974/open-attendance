# Monorepo 遷移紀錄

日期：2026-05-24

## 來源 Repo

| 子系統 | 來源路徑 | 來源分支 | 來源 commit | 目標路徑 |
| --- | --- | --- | --- | --- |
| API | `/Users/jinx/projects/attendance/api` | `dev` | `8342408` | `services/api` |
| Admin | `/Users/jinx/projects/attendance/admin` | `dev` | `2a5672d` | `apps/admin` |
| Mobile App | `/Users/jinx/projects/attendance/app` | `dev` | `9f236e5` | `apps/mobile` |
| Docs | `/Users/jinx/projects/attendance/docs` | `dev` | `3e7a4fd` | `docs` |

## 遷移策略

- 採最新快照匯入，不保留四個來源 repo 的 Git 歷史。
- 舊 repo 保留作為歷史歸檔。
- 遷移前已將 `app`、`docs` 的既有未提交修改各自 commit，確保來源快照來自乾淨 HEAD。
- 第一階段只搬家，不重構、不改功能。

## 驗證紀錄

- [ ] API typecheck
- [ ] API tests
- [ ] Admin build
- [ ] Mobile analyze
