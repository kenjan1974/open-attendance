# API 部署指南

若你要改成部署到 Azure，請改看 [AZURE-DEPLOYMENT.md](./AZURE-DEPLOYMENT.md)。本文件保留目前 Render 為主的正式部署流程。

本文件描述後端 API 的正式環境部署方式。以目前專案規模與單人維護成本來看，建議採用「GitHub 負責驗證與自動升版，Render 負責實際託管與自動部署」的版本。

## 建議版本

- 日常開發只使用 `dev` 分支。
- GitHub Actions 在 `dev` push 後自動執行檢查。
- 檢查通過後，自動建立或更新 `dev -> main` 的 Pull Request，並啟用 auto-merge。
- `main` 有新 commit 後，由 Render Web Service 對 `main` 自動部署。

這個版本比「workflow 直接把 `dev` 推進 `main`」更穩定，原因如下：

- 保留 `main` branch protection，不需要在自動化流程中硬繞權限。
- 只有通過檢查的版本才會進到 `main`，能降低正式環境事故率。
- 對單人開發者來說，日常只需維護 `dev`，正式版仍保有完整 PR 歷史與回溯點。

## 自動化流程

```text
push dev
  -> GitHub Actions 執行 api CI
  -> 成功後建立/更新 dev -> main PR
  -> GitHub Auto-merge 合併 PR
  -> Render 偵測 main 更新
  -> Render Web Service 自動重新建置與部署
```

## GitHub 設定

### 分支策略

- `dev`：日常開發與整合。
- `main`：正式部署來源。

### `main` branch protection 建議

在 GitHub repository settings 的 branch protection rules 中，對 `main` 建議至少開啟以下選項：

1. Require a pull request before merging
2. Require status checks to pass before merging
3. Allow auto-merge
4. 單人維護時可不要求 reviewer approval
5. Disable direct push to `main`

建議將 API CI workflow 的 job name 固定為 `api-ci`，並把它加入 required status checks。

### Actions 權限設定

在 GitHub repository settings 的 Actions -> General 中，建議確認以下選項：

1. Workflow permissions：`Read and write permissions`
2. Allow GitHub Actions to create and approve pull requests：`On`

### GitHub Actions 建議拆分

建議保留兩個 workflow：

1. `ci.yml`
   - 觸發：`push` 到 `dev`、`pull_request` 到 `main`
   - 任務：`npm ci`、`npm run lint:check`、`npm run typecheck`、`npm run audit:high`、`npm run build`、`npm test`
2. `promote.yml`
   - 觸發：`workflow_run`，當 `ci.yml` 在 `dev` 成功後執行
   - 任務：建立或更新 `dev -> main` PR，並對該 PR 啟用 auto-merge

目前 repo 內已落地以下檔案：

- `.github/workflows/ci.yml`
- `.github/workflows/promote.yml`

推薦使用 GitHub 內建 `GITHUB_TOKEN`，不要額外建立 PAT。只要 workflow permissions 允許 `contents: write` 與 `pull-requests: write` 即可。

### 初次啟用注意事項

`promote.yml` 使用 `workflow_run` 事件。GitHub 只有在該 workflow 已存在於 default branch 時，才會穩定觸發這個事件。

這裡的意思是：不只要在本機或 `dev` 分支看得到 workflow 檔，還要確認 GitHub 上的 `main` 分支已經實際包含以下兩個檔案：

- `.github/workflows/ci.yml`
- `.github/workflows/promote.yml`

可用以下任一方式確認：

1. GitHub 網頁切到 `main` 分支，直接打開 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml`。
2. 本機執行以下指令，確認 `origin/main` 能讀到檔案內容：

```bash
git show origin/main:.github/workflows/ci.yml
git show origin/main:.github/workflows/promote.yml
```

若出現 `fatal: path ... not in 'origin/main'`，表示 workflow 尚未進入 default branch；這時 `workflow_run` 很可能不會穩定觸發，而且 branch protection 的 required checks 也可能還選不到 `api-ci`。

因此第一次啟用時，建議流程如下：

1. 先手動開一次 PR，把 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 合併進 default branch。
2. 這次手動合併完成後，之後再 push `dev`，就可以交給自動 PR 與 auto-merge 流程接手。

### 關於 lint 與 typecheck

`package.json` 目前拆成純檢查與本地修正兩種指令：

- `npm run lint:check`：CI 使用，不改檔。
- `npm run lint:fix`：本地修正用，會改檔。
- `npm run typecheck`：只做 TypeScript 型別檢查，不輸出建置產物。

因此 CI 阻擋條件是：

1. `npm ci`
2. `npm run lint:check`
3. `npm run typecheck`
4. `npm run audit:high`
5. `npm run build`
6. `npm test`

### 不建議的做法

不要讓 workflow 在 CI 成功後直接 `git push origin main`。這會破壞 branch protection 的價值，也會讓權限管理與稽核變得混亂。

## GitHub 後台超細版點選清單

若你是第一次啟用這套流程，請先做完「workflow 先進 `main`」這個前置步驟，再往下點 GitHub 後台設定；否則後面的 auto-merge、`workflow_run` 與 required checks 可能都不會完整生效。

### 0. 先判斷能不能直接用 `dev -> main` 做第一次 PR

如果你之前長期只 push `dev`，而 `main` 很久沒 merge，先不要預設 `dev` 只差兩個 workflow 檔。

1. 打開 GitHub 上的 `attendance-api` repo 首頁。
2. 點上方的 `Pull requests`。
3. 點右上角 `New pull request`。
4. 把 `base` 切成 `main`，把 `compare` 切成 `dev`。
5. 先不要急著按 `Create pull request`，先看中間的 diff 摘要，並點 `Files changed`。
6. 如果你只看到 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 這兩個檔案，可以直接用這個 PR 當作第一次 bootstrap PR。
7. 如果你看到很多 API 程式碼、migration、設定檔，或 GitHub 顯示 `This branch has conflicts that must be resolved`，不要直接 merge 這個 `dev -> main` PR；請改用下一節的安全版 bootstrap branch。

### 0-A. 如果 `dev` 與 `main` 差很多，建議用安全版 bootstrap branch

這個做法的目的，是只把 workflow 兩個檔案送進 `main`，避免把 `dev` 上其他尚未準備發版的內容一起推進正式分支。

1. 在本機進入 API repo，執行以下指令：

```bash
cd /Users/jinx/projects/attendance/api
git checkout main
git pull origin main
git checkout -b chore/bootstrap-workflows-main
git checkout dev -- .github/workflows/ci.yml .github/workflows/promote.yml
git status
git commit -m "chore(api): bootstrap workflows on main"
git push -u origin chore/bootstrap-workflows-main
```

2. 回到 GitHub 的 `attendance-api` repo 首頁。
3. 如果畫面上方出現 `Compare & pull request`，直接點它。
4. 如果沒有出現，點 `Pull requests -> New pull request`。
5. 把 `base` 設成 `main`，把 `compare` 設成 `chore/bootstrap-workflows-main`。
6. 點 `Files changed`，確認只剩兩個 workflow 檔。
7. 點 `Create pull request`。
8. Title 建議填 `chore(api): bootstrap workflows on main`。
9. Description 可填 `Bootstrap GitHub Actions workflows into main before enabling workflow_run automation.`
10. 用目前 repo 允許的 merge method 手動 merge 這個 PR。
11. Merge 完後回 `Code` 頁，切到 `main`，確認 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 已存在。

### 1. Actions 權限頁面怎麼點

1. 進 repo 後，點上方的 `Settings`。
2. 左側欄點 `Actions`。
3. 再點 `General`。
4. 捲到 `Actions permissions` 區塊，確認 repository 內的 actions 沒有被禁止。
5. 再往下捲到 `Workflow permissions`。
6. 選 `Read and write permissions`。
7. 勾 `Allow GitHub Actions to create and approve pull requests`。
8. 點頁面底部的 `Save`。

### 2. Pull Requests 頁面怎麼點

1. 在 `Settings` 左側欄點 `General`。
2. 捲到 `Pull Requests` 區塊。
3. 勾 `Allow auto-merge`。
4. 勾 `Allow merge commits`。
5. 如果 `Allow merge commits` 是灰色 disabled，不要硬往下設，先回頭二選一：
   - 啟用 repo 或 organization 對 merge commits 的允許；或
   - 把 `promote.yml` 內的 `gh pr merge --auto --merge` 改成 repo 目前允許的 merge method
6. `Allow squash merging`、`Allow rebase merging` 保留現狀即可。
7. 若頁面有 `Save` 按鈕就按 `Save`。

### 3. 第一次先建立 `main` 的保護規則

1. 在 `Settings` 左側欄點 `Branches`。
2. 在 `Branch protection rules` 區塊點 `Add rule` 或 `Add branch protection rule`。
3. `Branch name pattern` 填 `main`。
4. 勾 `Require a pull request before merging`。
5. 單人維護時不要勾 `Require approvals`。
6. 如果此時畫面已經可以搜尋到 `api-ci`，就勾 `Require status checks to pass before merging`，並把 `api-ci` 加進 required checks。
7. 如果此時還搜尋不到 `api-ci`，先不要卡在這裡；這一步先只把其他規則存起來，等下一節讓 CI 跑過一次再回來補。
8. 勾 `Do not allow bypassing the above settings`。
9. 不要額外開任何 direct push exemption 或 bypass 權限。
10. 點 `Create` 或 `Save changes`。

### 4. 先讓 `api-ci` 跑一次，讓 required check 名稱出現

1. 回到本機，切回 `dev`。
2. push 一個很小的測試 commit 到 `dev`。
3. 回 GitHub repo，點上方 `Actions`。
4. 點左側的 `API CI`。
5. 確認最新一次針對 `dev` 的 run 成功。
6. 成功後再點左側的 `API Promote`，確認它有被觸發。
7. 再點上方 `Pull requests`，確認有出現 `dev -> main` PR，或既有 PR 已被更新。

### 5. 把 `api-ci` 補進 required checks

1. 回 `Settings -> Branches`。
2. 找到 `main` 的保護規則，點 `Edit`。
3. 勾 `Require status checks to pass before merging`。
4. 在搜尋框輸入 `api-ci`。
5. 選取 `api-ci`。
6. 點 `Save changes`。

### 6. 最後確認自動合併有接上

1. 點 `Pull requests`，打開 `dev -> main` PR。
2. 確認 PR 底部或側邊有 `Auto-merge enabled`。
3. 如果沒有看到，先檢查：
   - `API CI` 是否成功
   - `Allow auto-merge` 是否已開
   - `Allow merge commits` 是否與 workflow 一致
   - PR 是否有 conflict
4. 若 PR 無 conflict 且 checks 全綠，GitHub 會自動把 `dev` merge 進 `main`。

### 7. 設定完成後，日常只要做什麼

1. 平常只在 `dev` 開發、commit、push。
2. 只要 `API CI` 通過，而且 `dev -> main` 沒有 merge conflict，GitHub 就會自動建立或更新 PR，並在條件滿足後自動 merge 進 `main`。
3. 如果 `API CI` 失敗，就不會自動 merge。
4. 如果 `main` 上有新的 hotfix 或任何會和 `dev` 衝突的提交，PR 會停在 open 狀態，不會自動 merge；你必須先把 `main` 同步回 `dev` 後再 push。
5. 本機的 `main` 很久沒更新，不會直接阻止 GitHub 自動化；真正參與自動合併的是 GitHub 上的 `main`。但你在本機要判斷差異或解 conflict 前，仍建議先 `git fetch origin` 並更新本機 `main`。

### 8. 舊 Docker 服務如何遷移到 Native Node Runtime

如果你一開始是在 Render 選 Docker runtime，之後要改成目前建議的 Node runtime，建議不要直接在原服務上硬切，而是建立一個新的 Web Service 來接手，流程如下：

1. 先保留舊的 Docker 服務，不要立刻刪除。
2. 到 Render 新增一個 Web Service，repository 選 `attendance-api`，branch 選 `main`。
3. 新服務的 `Runtime` 選 `Node`，不要選 Docker。
4. `Root Directory` 視 repository 結構決定：如果 Render 連的是獨立 `attendance-api` repo，可留空；如果 Render 連的是 monorepo 根目錄，才填 `api`。
5. `Build Command` 設為 `npm ci --include=dev && npm run build`。
6. `Start Command` 設為 `npm run start:prod`，這個 script 會實際執行 `node --dns-result-order=ipv4first dist/src/main.js`。
7. `Health Check Path` 設為 `/api/v1/health`。
8. 把舊服務的環境變數完整複製到新服務，至少包含 `NODE_ENV`、`DATABASE_URL`、`JWT_SECRET`、`JWT_REFRESH_SECRET`、`CORS_ORIGINS`、`ENCRYPTION_KEY`。
9. 部署成功後，直接測 `GET /api/v1/health`，確認回傳正常。
10. 確認 admin 正式站可正常連到 API，沒有 CORS 錯誤。
11. 確認穩定運作後，再把舊 Docker 服務停用或刪除，避免之後誤用舊設定。

如果你不確定舊服務用了哪些環境變數，先把 Render 舊服務頁面的 `Environment` 全部抄出來，再逐一搬到新服務。

## Render Web Service 設定

### 建議使用 Native Node Runtime

雖然 repo 內已有 Dockerfile，但對目前目標來說，Render 的 Native Node Runtime 維護成本更低，建議優先使用。

建議設定如下：

- Service type：Web Service
- Runtime：Node
- Branch：`main`
- Auto-Deploy：`On`
- Root Directory：若 Render 連的是獨立 `attendance-api` repo，可留空；若連的是 monorepo 根目錄，填 `api`
- Build Command：`npm ci --include=dev && npm run build`
- Start Command：`npm run start:prod`

> **為什麼不用 `npm run start:prod`？**
> `nest-cli.json` 的 `sourceRoot: "src"` 使得編譯輸出落在 `dist/src/main.js`，但若 GitHub 上的 `package.json` 中 `start:prod` 腳本仍指向舊的 `dist/main`，npm script 就會找不到檔案。直接指定完整路徑可避免本機與部署版本不同步造成的路徑錯誤。`--dns-result-order=ipv4first` 則是為了確保 Supabase 連線優先使用 IPv4。

若 Render 已設定 `NODE_ENV=production`，`npm ci` 可能不會安裝 build 階段需要的 devDependencies，進而出現 `sh: 1: nest: not found`。這時請改用 `npm ci --include=dev && npm run build`。

`Root Directory` 看的不是原始碼放在 `src/` 還是別處，而是 Render 要從哪個資料夾當成專案根目錄執行 `npm ci`、`npm run build`、`npm run start:prod`。只要 Render 目前所在資料夾能直接找到 `package.json`、`tsconfig.json`、`nest-cli.json` 這類專案根檔案，就不需要另外填 `Root Directory`。

### 健康檢查

建議將 Health Check Path 設為：

- `/api/v1/health`

專案在 `main.ts` 中設定全域 prefix，預設為 `api/v1`；健康檢查 controller 路徑為 `/health`，所以正式路徑應為 `/api/v1/health`。

### 環境變數

至少確認以下變數存在：

- `NODE_ENV=production`
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `CORS_ORIGINS=https://你的-admin-domain.onrender.com`
- `ENCRYPTION_KEY`

若啟用對應功能，還需要：

- `LINE_CHANNEL_ID`
- `LINE_CHANNEL_SECRET`
- `LINE_CALLBACK_URL`
- `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN`
- `LINE_MESSAGING_CHANNEL_SECRET`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_PRIVATE_KEY`
- `FIREBASE_CLIENT_EMAIL`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

### DATABASE_URL 注意事項

若資料庫使用 Supabase，建議優先使用 Session Mode Pooler 的 `DATABASE_URL`。

原因：

- 新版 Supabase 的 `db.xxx.supabase.co` 常為 IPv6 only
- Render 正式環境對這類連線較容易踩到 IPv4/IPv6 相容性問題
- Pooler host 可提供較穩定的 IPv4 連線方式

## 一次性建置步驟

1. 在 Render 建立 Web Service，連到 `attendance-api` repo。
2. 指定 production branch 為 `main`。
3. 使用 Native Node Runtime。
4. 若 Render 連的是獨立 `attendance-api` repo，`Root Directory` 留空即可；若 Render 連的是 monorepo 根目錄，`Root Directory` 填 `api`。
5. 設定 build command、start command 與 health check path。
6. 匯入正式環境變數。
7. 確認 `CORS_ORIGINS` 已包含 admin 正式網址。
8. 先將 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 手動合併進 `main` 一次。
9. 在 GitHub 開啟 Actions 權限、Pull Requests 的 auto-merge，並對 `main` 設定 branch protection。
10. 若 `Allow merge commits` 無法開啟，先把 `promote.yml` 的 merge 方式改成與 repo 允許的 merge method 一致。
11. 確認 Render Auto-Deploy 已打開。

## Render 後台超細版點選清單

### 1. 建立 Web Service

1. 登入 Render Dashboard。
2. 點右上角 `New +`。
3. 選 `Web Service`。
4. 如果還沒連 GitHub，先點 `Connect GitHub` 完成授權。
5. 在 repository 清單中選 `attendance-api`。
6. 進入建立頁後，確認 `Branch` 是 `main`。
7. `Runtime` 選 `Node`。
8. 如果 Render 連的是獨立 `attendance-api` repo，`Root Directory` 留空；如果連的是 monorepo 根目錄，`Root Directory` 填 `api`。
9. `Build Command` 填 `npm ci --include=dev && npm run build`。
10. `Start Command` 填 `node --dns-result-order=ipv4first dist/src/main.js`。
11. `Auto-Deploy` 選 `Yes`。
12. 如果建立頁就看得到 `Health Check Path`，直接填 `/api/v1/health`。
13. 點 `Create Web Service`。

### 2. 補健康檢查與基本設定

1. 進入剛建立的 `attendance-api` 服務頁。
2. 點 `Settings`。
3. 再確認 `Branch` 是 `main`。
4. 再確認 `Root Directory` 與 repository 結構一致：獨立 `attendance-api` repo 可留空；monorepo 根目錄則應填 `api`。
5. 再確認 `Auto-Deploy` 是 `Yes`。
6. 如果剛才建立時還沒填 `Health Check Path`，在這裡補填 `/api/v1/health`。
7. 點 `Save Changes`。

### 3. 補環境變數

1. 點服務頁的 `Environment`。
2. 逐筆新增以下最少需要的 key：
   - `NODE_ENV=production`
   - `DATABASE_URL`
   - `JWT_SECRET`
   - `JWT_REFRESH_SECRET`
   - `CORS_ORIGINS=https://你的-admin-domain.onrender.com`
   - `ENCRYPTION_KEY`
3. 如果正式環境有用到 LINE、FCM、Supabase Storage，再把對應的 key 一起補齊。
4. 點 `Save Changes`。

### 4. 部署驗證怎麼看

1. 點服務頁的 `Deploys` 或 `Events`。
2. merge 一筆 `dev -> main` 的 PR 後，確認 Render 有出現新的 deployment。
3. 等 deployment 狀態變成成功。
4. 直接打開 `https://attendance-api-prod.onrender.com/api/v1/health`。
5. 確認回傳 `status: ok`。
6. 再從 admin 正式站測一次登入或資料列表，確認沒有 CORS 錯誤。

## 發版後驗證

每次 main 自動部署完成後，至少確認以下項目：

1. `GET /api/v1/health` 回傳 `status: ok`
2. admin 正式站能正常呼叫 API，不出現 CORS 錯誤
3. 資料庫可正常連線
4. 登入與 refresh token 流程正常
5. 若有開啟 LINE/FCM，至少驗證一條最小通知流程

## 常見問題

### Render 顯示服務啟動成功，但 API 打不通

先檢查：

1. Start Command 是否為 `node --dns-result-order=ipv4first dist/src/main.js`
2. 應用是否有讀取 Render 提供的 `PORT`
3. Health Check Path 是否填成 `/api/v1/health`

### API 可啟動，但連不到資料庫

若使用 Supabase，請優先檢查是否誤用了 `db.xxx.supabase.co` 而不是 pooler 連線字串。

### admin 出現 CORS 錯誤

通常是 `CORS_ORIGINS` 未包含 admin 正式網址，或網址協定/網域拼錯。

### 正式環境打不開 Swagger

這是預期行為。`main.ts` 只在非 production 環境啟用 Swagger。

### 是否要在 Render 使用 Dockerfile

若目標是最低維護成本，不建議目前使用 Docker 部署。Native Node Runtime 足夠，而且設定更少、排錯更直接。

## 本地檢查指令

```bash
npm ci
npm run lint:check
npm run typecheck
npm run audit:high
npm run build
npm test
```
