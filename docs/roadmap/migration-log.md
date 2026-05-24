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

## 已完成

- [x] 建立 `apps/admin`、`apps/mobile`、`services/api`、`docs` 目錄結構。
- [x] 建立根 `README.md`、`TODO.md`、`package.json`、`.gitignore`。
- [x] 建立 root `.github/workflows/ci.yml`，改用 monorepo working-directory。
- [x] 將 Azure deploy workflow 移到 root 並改為手動觸發。
- [x] 子專案 Git hook setup 在 monorepo 下 no-op，避免 `npm ci` 改寫 root hooksPath。

## 驗證紀錄

- [x] API typecheck (`npm run typecheck`)
- [x] API tests (`npm test -- --runInBand`, 25 suites/85 tests)
- [x] Admin build (`npm run build`, only existing chunk size warning)
- [x] Mobile analyze (`flutter analyze`)

## 開源清理紀錄

- [x] 敏感內部文件與上架素材已移至 private archive。
- [x] Mobile bundle/package id 改為 `org.openattendance.mobile`。
- [x] LINE/Google/Firebase 正式 ID 改為 placeholder。
- [x] 新增公開版 `firebase_options.dart` placeholder 與 Firebase 設定範例檔。
