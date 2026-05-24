# Admin 部署指南

若你要改成部署到 Azure，請改看 [AZURE-DEPLOYMENT.md](./AZURE-DEPLOYMENT.md)。本文件保留目前 Render 為主的正式部署流程。

本文件描述管理後台的正式環境部署方式。以目前專案規模與單人維護成本來看，建議採用「GitHub 負責驗證與自動升版，Render 負責實際託管與自動部署」的版本。

## 建議版本

- 日常開發只使用 `dev` 分支。
- GitHub Actions 在 `dev` push 後自動執行檢查。
- 檢查通過後，自動建立或更新 `dev -> main` 的 Pull Request，並啟用 auto-merge。
- `main` 有新 commit 後，由 Render Static Site 對 `main` 自動部署。

這個版本比「workflow 直接把 `dev` 推進 `main`」更穩定，原因如下：

- 仍然保留 `main` branch protection，不需要為了自動化而繞過保護規則。
- 只要 CI 失敗，就不會進到 `main`，Render 也不會部署錯誤版本。
- 對單人開發者來說，平常只要維護 `dev` 即可，正式發布仍然有一層可追蹤的 PR 歷史。

## 自動化流程

```text
push dev
  -> GitHub Actions 執行 admin CI
  -> 成功後建立/更新 dev -> main PR
  -> GitHub Auto-merge 合併 PR
  -> Render 偵測 main 更新
  -> Render Static Site 自動重新建置與部署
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

建議將 admin CI workflow 的 job name 固定為 `admin-ci`，並把它加入 required status checks。

### Actions 權限設定

在 GitHub repository settings 的 Actions -> General 中，建議確認以下選項：

1. Workflow permissions：`Read and write permissions`
2. Allow GitHub Actions to create and approve pull requests：`On`

### GitHub Actions 建議拆分

建議保留兩個 workflow：

1. `ci.yml`
   - 觸發：`push` 到 `dev`、`pull_request` 到 `main`
   - 任務：`npm ci`、`npm run lint`、`npm run build`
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

若出現 `fatal: path ... not in 'origin/main'`，表示 workflow 尚未進入 default branch；這時 `workflow_run` 很可能不會穩定觸發，而且 branch protection 的 required checks 也可能還選不到 `admin-ci`。

因此第一次啟用時，建議流程如下：

1. 先手動開一次 PR，把 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 合併進 default branch。
2. 這次手動合併完成後，之後再 push `dev`，就可以交給自動 PR 與 auto-merge 流程接手。

### 不建議的做法

不要讓 workflow 在 CI 成功後直接 `git push origin main`。這會讓 branch protection 形同虛設，也會讓後續權限管理變得混亂。

## Render Static Site 設定

### 基本設定

- Service type：Static Site
- Branch：`main`
- Auto-Deploy：`On`
- Build Command：`npm ci --include=dev && npm run build`
- Publish Directory：`dist`

若你目前採用 `dev -> main` 經 GitHub CI 與 auto-merge 後再交給 Render 部署的流程，`Auto-Deploy` 建議直接選 `On commit`，通常比 `After CI Check Pass` 更直覺也更穩定。

若 Render 在 build 時帶入 `NODE_ENV=production`，單純 `npm ci` 可能不會安裝 `typescript`、`vite` 這類建置需要的 devDependencies，進而導致建置失敗。這種情況請使用 `npm ci --include=dev && npm run build`。

### 環境變數

至少設定以下變數：

- `VITE_API_BASE_URL=https://attendance-api-prod.onrender.com/api/v1`

注意事項：

- 這個值必須包含 `/api/v1`，因為前端 axios client 直接以它作為 base URL。
- 不建議在字尾加 `/`，避免組合路徑時出現雙斜線。

### SPA Rewrite

本專案使用 React Router，Render Static Site 必須設定 rewrite，否則直接重新整理深層路由時會得到 404。

請在 Render Static Site 加入：

- Source：`/*`
- Destination：`/index.html`
- Action：`Rewrite`

### LINE Login Callback 設定

Admin 後台支援 LINE 一鍵登入（`POST /auth/line` → API 重導 LINE → 回呼 → 帶 `loginCode` 回 admin `/auth/callback`）。**LINE Console 與 API `.env` 兩邊都要設**，否則按下「以 LINE 登入」會在 LINE 端報錯。

#### 1. LINE Developers Console（[https://developers.line.biz/console/](https://developers.line.biz/console/)）

1. 進入專案使用的 LINE Login channel。
2. 切到 **LINE Login** 頁籤 → **Callback URL** 欄位，加入 admin 部署網址加上 `/auth/line/callback`。注意：Callback URL 是 **API 端的**路徑，不是 admin 路徑。
   - 開發機：`http://localhost:3000/api/v1/auth/line/callback`
   - 正式環境：`https://attendance-api-prod.onrender.com/api/v1/auth/line/callback`
3. 多個環境可直接以換行新增多筆。
4. 同頁確認 **Web app** 已啟用、**Email address permission**（若有用到）已申請。
5. 儲存。

#### 2. API 端 `.env` / Render Environment

API（Render Web Service）需要設：

- `LINE_CHANNEL_ID`
- `LINE_CHANNEL_SECRET`
- `LINE_CALLBACK_URL=https://attendance-api-prod.onrender.com/api/v1/auth/line/callback`（**必須與 LINE Console 完全一致**）
- `FRONTEND_URL=https://你的-admin-domain.onrender.com`（API 換完 loginCode 後重導回 admin 用，不要加 `/api/v1`、不要 trailing slash）

#### 3. 驗證

部署完成後在 admin 登入頁按「以 LINE 登入」：

- 已綁定員工 → 自動回到 admin 首頁。
- 未綁定 LINE 帳號 → 導向 admin `/auth/line-binding` 提示頁，告知請改用 App 完成綁定（admin 後台不提供綁定 UI）。

#### 常見錯誤

| 症狀                                           | 原因                                                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| LINE 端顯示 `400 invalid redirect_uri`         | LINE Console 的 Callback URL 沒加，或與 `LINE_CALLBACK_URL` 不一致（含 `http/https`、port、尾斜線都要對） |
| 回到 admin 後出現「LINE OAuth state 驗證失敗」 | API cookie 設定問題；確認 API 與 admin 同一根網域，或使用 Render 同一個專案                               |
| 一直回到 `/login` 並提示「LINE 登入碼無效」    | `loginCode` 已用過或 10 分鐘過期，重新點一次「以 LINE 登入」即可                                          |

## GitHub 後台超細版點選清單

若你是第一次啟用這套流程，請先做完「workflow 先進 `main`」這個前置步驟，再往下點 GitHub 後台設定；否則後面的 auto-merge、`workflow_run` 與 required checks 可能都不會完整生效。

### 0. 先判斷能不能直接用 `dev -> main` 做第一次 PR

如果你之前長期只 push `dev`，而 `main` 很久沒 merge，先不要預設 `dev` 只差兩個 workflow 檔。

1. 打開 GitHub 上的 `attendance-admin` repo 首頁。
2. 點上方的 `Pull requests`。
3. 點右上角 `New pull request`。
4. 把 `base` 切成 `main`，把 `compare` 切成 `dev`。
5. 先不要急著按 `Create pull request`，先看中間的 diff 摘要，並點 `Files changed`。
6. 如果你只看到 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 這兩個檔案，可以直接用這個 PR 當作第一次 bootstrap PR。
7. 如果你看到很多前端程式碼、設定檔，或 GitHub 顯示 `This branch has conflicts that must be resolved`，不要直接 merge 這個 `dev -> main` PR；請改用下一節的安全版 bootstrap branch。

### 0-A. 如果 `dev` 與 `main` 差很多，建議用安全版 bootstrap branch

這個做法的目的，是只把 workflow 兩個檔案送進 `main`，避免把 `dev` 上其他尚未準備發版的內容一起推進正式分支。

1. 在本機進入 admin repo，執行以下指令：

```bash
cd /Users/jinx/projects/attendance/admin
git checkout main
git pull origin main
git checkout -b chore/bootstrap-workflows-main
git checkout dev -- .github/workflows/ci.yml .github/workflows/promote.yml
git status
git commit -m "chore(admin): bootstrap workflows on main"
git push -u origin chore/bootstrap-workflows-main
```

2. 回到 GitHub 的 `attendance-admin` repo 首頁。
3. 如果畫面上方出現 `Compare & pull request`，直接點它。
4. 如果沒有出現，點 `Pull requests -> New pull request`。
5. 把 `base` 設成 `main`，把 `compare` 設成 `chore/bootstrap-workflows-main`。
6. 點 `Files changed`，確認只剩兩個 workflow 檔。
7. 點 `Create pull request`。
8. Title 建議填 `chore(admin): bootstrap workflows on main`。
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
6. 如果此時畫面已經可以搜尋到 `admin-ci`，就勾 `Require status checks to pass before merging`，並把 `admin-ci` 加進 required checks。
7. 如果此時還搜尋不到 `admin-ci`，先不要卡在這裡；這一步先只把其他規則存起來，等下一節讓 CI 跑過一次再回來補。
8. 勾 `Do not allow bypassing the above settings`。
9. 不要額外開任何 direct push exemption 或 bypass 權限。
10. 點 `Create` 或 `Save changes`。

### 4. 先讓 `admin-ci` 跑一次，讓 required check 名稱出現

1. 回到本機，切回 `dev`。
2. push 一個很小的測試 commit 到 `dev`。
3. 回 GitHub repo，點上方 `Actions`。
4. 點左側的 `Admin CI`。
5. 確認最新一次針對 `dev` 的 run 成功。
6. 成功後再點左側的 `Admin Promote`，確認它有被觸發。
7. 再點上方 `Pull requests`，確認有出現 `dev -> main` PR，或既有 PR 已被更新。

### 5. 把 `admin-ci` 補進 required checks

1. 回 `Settings -> Branches`。
2. 找到 `main` 的保護規則，點 `Edit`。
3. 勾 `Require status checks to pass before merging`。
4. 在搜尋框輸入 `admin-ci`。
5. 選取 `admin-ci`。
6. 點 `Save changes`。

### 6. 最後確認自動合併有接上

1. 點 `Pull requests`，打開 `dev -> main` PR。
2. 確認 PR 底部或側邊有 `Auto-merge enabled`。
3. 如果沒有看到，先檢查：
   - `Admin CI` 是否成功
   - `Allow auto-merge` 是否已開
   - `Allow merge commits` 是否與 workflow 一致
   - PR 是否有 conflict
4. 若 PR 無 conflict 且 checks 全綠，GitHub 會自動把 `dev` merge 進 `main`。

### 7. 設定完成後，日常只要做什麼

1. 平常只在 `dev` 開發、commit、push。
2. 只要 `Admin CI` 通過，而且 `dev -> main` 沒有 merge conflict，GitHub 就會自動建立或更新 PR，並在條件滿足後自動 merge 進 `main`。
3. 如果 `Admin CI` 失敗，就不會自動 merge。
4. 如果 `main` 上有新的 hotfix 或任何會和 `dev` 衝突的提交，PR 會停在 open 狀態，不會自動 merge；你必須先把 `main` 同步回 `dev` 後再 push。
5. 本機的 `main` 很久沒更新，不會直接阻止 GitHub 自動化；真正參與自動合併的是 GitHub 上的 `main`。但你在本機要判斷差異或解 conflict 前，仍建議先 `git fetch origin` 並更新本機 `main`。

## 建議的 GitHub CI 檢查內容

對管理後台而言，最低限度建議如下：

1. `npm ci`
2. `npm run lint`
3. `npm run build`

目前專案的 Playwright 測試較適合作為手動驗證或發版前驗證，不建議在每次 `dev` push 都阻擋流程，否則單人維護成本會偏高。

## 一次性建置步驟

1. 在 Render 建立 Static Site，連到 `attendance-admin` repo。
2. 指定 production branch 為 `main`。
3. `Build Command` 建議設為 `npm ci --include=dev && npm run build`，再設定 publish directory。
4. 加入 `VITE_API_BASE_URL`。
5. 補上 SPA rewrite 規則。
6. 先將 `.github/workflows/ci.yml` 與 `.github/workflows/promote.yml` 手動合併進 `main` 一次。
7. 在 GitHub 開啟 Actions 權限、Pull Requests 的 auto-merge，並對 `main` 設定 branch protection。
8. 若 `Allow merge commits` 無法開啟，先把 `promote.yml` 的 merge 方式改成與 repo 允許的 merge method 一致。
9. 確認 Render Auto-Deploy 已打開。

## Render 後台超細版點選清單

### 1. 建立 Static Site

1. 登入 Render Dashboard。
2. 點右上角 `New +`。
3. 選 `Static Site`。
4. 如果還沒連 GitHub，先點 `Connect GitHub` 完成授權。
5. 在 repository 清單中選 `attendance-admin`。
6. 進入建立頁後，確認 `Branch` 是 `main`。
7. `Build Command` 填 `npm ci --include=dev && npm run build`。
8. `Publish Directory` 填 `dist`。
9. `Auto-Deploy` 選 `Yes`。
10. 點 `Create Static Site`。

### 2. 補環境變數

1. 進入剛建立的 `attendance-admin` 服務頁。
2. 點上方或左側的 `Environment`。
3. 點 `Add Environment Variable`。
4. Key 填 `VITE_API_BASE_URL`。
5. Value 填 `https://attendance-api-prod.onrender.com/api/v1`。
6. 點 `Save Changes` 或對應的儲存按鈕。

### 3. 補 SPA rewrite 規則

1. 在服務頁點 `Redirects/Rewrites`。
2. 點 `Add Rule`。
3. Source 填 `/*`。
4. Destination 填 `/index.html`。
5. Action 選 `Rewrite`。
6. 點 `Save`。

### 4. 檢查 Render 是否會跟著 `main` 自動部署

1. 回服務頁的 `Settings` 或基本設定頁。
2. 確認 `Branch` 仍是 `main`。
3. 確認 `Auto-Deploy` 是 `Yes`。
4. 如果剛才沒有在建立頁設好，可在這裡補改並儲存。

### 5. 部署驗證怎麼看

1. 點服務頁的 `Deploys` 或 `Events`。
2. merge 一筆 `dev -> main` 的 PR 後，確認 Render 有出現新的 deployment。
3. 等 deployment 狀態變成成功。
4. 點開正式站首頁。
5. 重新整理 `/login`。
6. 再手動打開一個深層路由，例如 `/employees` 或 `/my/leave-requests`，確認不會 404。

## 發版後驗證

每次 main 自動部署完成後，至少確認以下項目：

1. 首頁與登入頁可正常開啟。
2. 重新整理 `/login`、`/employees`、`/my/leave-requests` 這類深層路由不會 404。
3. 登入後 API 呼叫的 host 指向正式 API，而不是 `localhost`。
4. token refresh 流程能正常呼叫 `${VITE_API_BASE_URL}/auth/refresh`。

## 常見問題

### 重新整理畫面出現 404

通常是 Render 沒有設定 SPA rewrite，請檢查 `/* -> /index.html`。

### 前端成功部署，但 API 打到本機

通常是 `VITE_API_BASE_URL` 沒有在 Render 設定，或值仍然是開發環境 URL。

### `main` 有更新，但 Render 沒有自動部署

通常是以下其中一項：

1. Render 連錯 repo 或 branch 不是 `main`
2. Auto-Deploy 被關掉
3. GitHub PR 沒有真的 merge 到 `main`

## 本地檢查指令

```bash
npm ci
npm run lint
npm run build
```

若本地這三步無法通過，就不應該讓自動流程推進到 `main`。
