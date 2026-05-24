# API Azure 部署實作手冊

本文件是 `attendance-api` 部署到 Azure App Service 的實際操作版手冊。

若你還在看方案評估、成本或架構取捨，先看 [AZURE-DEPLOYMENT.md](./AZURE-DEPLOYMENT.md)。

## 適用範圍

這份手冊假設你要：

1. 把 `api` 從 Render Web Service 改到 Azure App Service
2. 正式部署來源仍然是 GitHub `main`
3. 保留現有 NestJS / Node 20 架構
4. PostgreSQL 與 Storage 仍然使用 Supabase

## 先決條件

開始前先確認：

1. 你有 Azure 訂閱可建立 App Service
2. 你有 GitHub repo 的 admin 權限
3. 本地已能通過 `npm run build`
4. 你已整理好正式環境需要的 env 清單
5. 若要切正式網址，你有 DNS 管理權限

## 這份手冊採用的部署方式

這份手冊分成兩條部署路徑：

1. 先用本機手動部署，直接把 build 後的 zip 推到 Azure Web App
2. 若後續驗證沒問題，再改成 GitHub Actions 自動部署

這樣安排的原因是：

1. 你可以先保留現有 Render，不動正式流量，只測 Azure 的速度與穩定度
2. 目前 repo 的正式啟動是 `npm run start:prod`
3. NestJS build 需要 devDependencies，所以不論手動或自動部署，都建議先在可控環境完成 build

repo 內也已提供後續可切換的 workflow：`.github/workflows/deploy-azure-web-app.yml`。

## Step 1：在 Azure 建立 Resource Group

Azure Portal 路徑：

1. `Resource groups`
2. `Create`

建議填法：

- Resource group：`rg-attendance-prod`
- Region：選離使用者近且你的訂閱可用的區域

admin 與 api 可以共用同一個 Resource Group。

## Step 2：建立 App Service Plan

Azure Portal 路徑：

1. 搜尋 `App Service plans`
2. `Create`

注意：如果你在 Step 3 的 `Create Web App` 畫面已經選到 `rg-attendance-prod`，但下拉選單裡無法直接選到既有的 `asp-attendance-prod-b1`，可以先略過這一步，直接在 Step 3 內建立新的 plan，並把 pricing plan 重選為 `Basic B1`。

建議填法：

- Name：`asp-attendance-prod-b1`
- Operating System：`Linux`
- Pricing plan：`Basic B1`

對目前 10 幾人的系統，這個起步規格通常夠用。

## Step 3：建立 Web App

Azure Portal 路徑：

1. 搜尋 `App Services`
2. `Create`
3. 選 `Web App`

### Basics

建議填法：

- Resource Group：`rg-attendance-prod`
- Name：`attendance-api-prod`
- Publish：`Code`
- Runtime stack：`Node 24`
- Operating System：`Linux`
- Region：選離使用者近的可用區域
- Linux Plan：若看不到 `asp-attendance-prod-b1`，直接 `Create new`，並重新選 `Basic B1`

實際上這一步的可選 Runtime 只有 `Node 24` 與 `Node 22 LTS`，目前以 `Node 24` 為準。

### Monitoring

建議：

這一段在 Linux Web App 的建立畫面上未必能直接選到 `Enable Application Insights`，實務上可以先完成 Web App 建立，之後再到 Web App 內開啟 Application Insights。

建議後續建立：

- Application Insights：`appi-attendance-api-prod`

## Step 4：先完成 Web App 基本設定

建立完成後，先進入 `attendance-api-prod` 做以下設定。

### 4.1 General settings

Azure Portal 路徑：

1. `Settings`
2. `Configuration`
3. `General settings`

確認：

- Stack：`Node`
- Major version：`24`
- Startup Command：`npm run start:prod`

這裡維持走 npm script，因為 `api/package.json` 的 `start:prod` 已經對應到 `node --dns-result-order=ipv4first dist/src/main.js`，避免文件和實際啟動命令分散在兩處。

### 4.2 Application Insights

Azure Portal 路徑：

1. `Monitoring`
2. `Application Insights`

若尚未啟用，請在這裡選 `Enable`，並建立或選取 `appi-attendance-api-prod`。

Linux Web App 建立畫面若無法直接勾選監控，這是目前實際的操作差異，不影響後續啟用 Application Insights。

### 4.3 Health check

Azure Portal 路徑：

1. `Settings`
2. `Health check`

設定：

- Path：`/api/v1/health`

這個路徑對應目前程式的 health controller 與 `api/v1` 全域 prefix。

## Step 5：設定 App Settings

Azure Portal 路徑：

1. `Settings`
2. `Environment variables`
3. `App settings`

至少先補：

- `NODE_ENV=production`
- `DATABASE_URL=...`
- `JWT_SECRET=...`
- `JWT_REFRESH_SECRET=...`
- `ENCRYPTION_KEY=...`
- `CORS_ORIGINS=https://admin.example.com`
- `FRONTEND_URL=https://admin.example.com`
- `LINE_CALLBACK_URL=https://api.example.com/api/v1/auth/line/callback`
- `SUPABASE_URL=...`
- `SUPABASE_SERVICE_ROLE_KEY=...`

若目前正式環境有用到，也一併補齊：

- `LINE_CHANNEL_ID`
- `LINE_CHANNEL_SECRET`
- `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN`
- `LINE_MESSAGING_CHANNEL_SECRET`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_PRIVATE_KEY`
- `FIREBASE_PRIVATE_KEY_BASE64`（選填；若 Azure 貼 PEM 容易跑版，建議改用這個）
- `FIREBASE_CLIENT_EMAIL`

FCM private key 建議：

1. `FIREBASE_PRIVATE_KEY` 可填服務帳戶 JSON 裡的 `private_key`，保留 `-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n` 這種字面 `\n` 格式。
2. 若 Azure App Settings 貼上後推播出現 `DECODER routines::unsupported`，改用 `FIREBASE_PRIVATE_KEY_BASE64`。做法是在本機把 PEM 字串 base64 後貼到 Azure，並移除或清空 `FIREBASE_PRIVATE_KEY`，避免多行、引號或跳脫字元被 Portal 改寫。
3. API 啟動時會先驗證 private key 格式；若格式錯誤，FCM 會停用並在 log 顯示初始化失敗，不會等到發送通知時才報錯。

LINE 相關網址補充：

1. 如果你現在先用 Azure 預設網域驗證 API，`LINE_CALLBACK_URL` 應改成 `https://attendance-api-prod.azurewebsites.net/api/v1/auth/line/callback`
2. `LINE_MESSAGING_WEBHOOK_URL` 不是這個 repo 會讀取的 Azure App Setting；它通常是到 LINE Developers Console 裡設定的 Webhook URL
3. 若要讓 LINE Messaging Webhook 事件打到 Azure，請在 LINE Developers Console 把 Webhook URL 設成 `https://attendance-api-prod.azurewebsites.net/api/v1/line/webhook`
4. 如果你目前只是先測一般 API 的速度與停頓，不測 LINE Login / LINE Webhook，這兩個值可以先維持舊站，等確認 Azure 表現後再切

設定完成後，記得 `Save`，讓 App Service 重新啟動一次。

## Step 6：本機打包部署檔

如果你現在只是想先測 Azure API 的速度與停頓是否改善，這一步先不要動 Render，也不用先改 GitHub Actions。

建議直接在本機把可執行產物打成 zip，再手動推到 Azure。

在 `api/` 目錄執行：

```bash
npm ci --include=dev
npm run build
npm prune --omit=dev
zip -r release.zip dist node_modules package.json package-lock.json
```

這份 zip 會和目前 GitHub Actions 的部署內容一致，優點是：

1. Azure 端不用再跑 build
2. 可直接驗證 Azure App Service 本身的表現
3. 不會影響現有 Render 部署流程

注意：`npm prune --omit=dev` 會把你本機目前安裝的 devDependencies 一起移除。若部署完還要回本機繼續開發，請再跑一次 `npm ci --include=dev` 把開發依賴裝回來。

## Step 7：用 Azure CLI 手動部署到 Web App

Azure Linux Web App 不建議用 Kudu 的 Zip Push Deploy UI，手動測試時以 Azure CLI 最穩。

若本機還沒安裝 Azure CLI，先安裝並登入：

```bash
az login
az account set --subscription "<你的 Azure Subscription 名稱或 ID>"
```

接著在 `api/` 目錄執行：

```bash
az webapp deploy \
  --resource-group rg-attendance-prod \
  --name attendance-api-prod \
  --src-path ./release.zip
```

這個指令會把 `release.zip` 直接部署到 Azure Web App，部署完成後 App Service 會自動重啟。

若你之後要再次手動更新版本，只要重跑一次 Step 6 的 build / zip，再重新執行這個 `az webapp deploy` 指令即可。

## Step 8：第一次手動部署後驗證

手動部署完成後，先測 Azure 預設網址：

- `https://attendance-api-prod.azurewebsites.net/api/v1/health`

若這裡不是 `status: ok`，先不要切任何正式流量。

建議至少再補測：

1. admin login
2. token refresh
3. 請假 preview / submit
4. 補卡與報表 API

## Step 9：若之後要改成 GitHub Actions 自動部署

等你確認 Azure 的速度與穩定度符合預期，再回來補這條自動部署路徑即可。

### 9.1 下載 Publish Profile

GitHub Actions 若要直接部署到 App Service，最簡單的做法是用 publish profile。

Azure Portal 路徑：

1. 進入 `attendance-api-prod`
2. `Overview`
3. `Get publish profile`

你會下載到一份 XML 檔，先保留，下一步要放進 GitHub Secret。

### 9.2 在 GitHub 設定 Secrets / Variables

GitHub 路徑：

1. `Settings`
2. `Secrets and variables`
3. `Actions`
4. `Secrets`
5. `New repository secret`

先建立 secret：

| 類型   | 名稱                           | 建議值                                   | 必填 | 用途                                       |
| ------ | ------------------------------ | ---------------------------------------- | ---- | ------------------------------------------ |
| Secret | `AZURE_WEBAPP_PUBLISH_PROFILE` | 從 Azure 下載的 publish profile XML 全文 | 是   | 讓 GitHub Actions 可以部署到 Azure Web App |

接著到 `Variables` 建立 repository variables：

1. `Settings`
2. `Secrets and variables`
3. `Actions`
4. `Variables`
5. `New repository variable`

| 類型     | 名稱                   | 建議值                | 必填 | 用途                                                        |
| -------- | ---------------------- | --------------------- | ---- | ----------------------------------------------------------- |
| Variable | `AZURE_DEPLOY_ENABLED` | `true`                | 是   | 控制 `main` branch 上的 Azure deploy workflow 是否實際執行  |
| Variable | `AZURE_WEBAPP_NAME`    | `attendance-api-prod` | 是   | 對應 Azure App Service 名稱，deploy action 會直接使用這個值 |

### 9.3 建立 GitHub Actions workflow

本 repo 已經提供 `.github/workflows/deploy-azure-web-app.yml`，會在 `main` branch push 與 `workflow_dispatch` 時觸發，但只有在 `AZURE_DEPLOY_ENABLED=true` 時才會真正執行。

workflow 的核心內容如下：

```yaml
name: Deploy API to Azure

on:
  push:
    branches:
      - main
  workflow_dispatch:

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - name: Install dependencies
        run: npm ci --include=dev

      - name: Build
        run: npm run build

      - name: Prune dev dependencies
        run: npm prune --omit=dev

      - name: Package app
        run: zip -r release.zip dist node_modules package.json package-lock.json

      - name: Deploy to Azure Web App
        uses: azure/webapps-deploy@v3
        with:
          app-name: ${{ vars.AZURE_WEBAPP_NAME }}
          publish-profile: ${{ secrets.AZURE_WEBAPP_PUBLISH_PROFILE }}
          package: release.zip
```

這份 workflow 的重點是：

1. 在 GitHub runner 做 `npm ci --include=dev`
2. 先 build 出 `dist`
3. 再用 `npm prune --omit=dev` 保留 production 依賴
4. 把 `dist + node_modules + package*.json` 一起部署

另外，workflow 也會在 deploy 前先檢查 `AZURE_WEBAPP_NAME` 與 `AZURE_WEBAPP_PUBLISH_PROFILE` 是否已設定，避免主 branch push 時直接炸掉。

等你真的要切自動部署時，再：

1. commit workflow
2. push 到 `main`
3. 到 GitHub Actions 觀察部署是否成功

## Step 10：設定自訂網域

Azure Portal 路徑：

1. 進入 `attendance-api-prod`
2. `Custom domains`
3. `Add custom domain`

這一步不一定要先去外面另外申請新網域，但你**一定要有一個自己可管理 DNS 的網域** 才能綁定。

如果你目前還沒有網域，有兩種做法：

1. 先向外部註冊商購買網域，再回 Azure 綁定 DNS
2. 直接在 Azure 買 `App Service domain`

建議正式使用：

- `api.example.com`

照 Azure 指示完成 DNS 驗證與憑證綁定。通常要先到網域商或 DNS 管理處新增 Azure 提示的 CNAME / A record 與 TXT record，驗證通過後才能完成綁定；如果要 HTTPS，再接著設定 managed certificate 或自有憑證。

## Step 11：同步更新對外整合設定

API 網址切換後，至少同步檢查：

1. `LINE_CALLBACK_URL`
2. LINE Developers Console 裡的 Webhook URL（若有用 LINE Messaging Webhook）
3. `FRONTEND_URL`
4. `CORS_ORIGINS`
5. admin 端的 `VITE_API_BASE_URL`

若漏掉這些設定，最常見問題會是：

1. LINE 登入 callback 回到舊站
2. LINE Webhook 驗證或事件仍然打到舊站
3. admin 能開站但 API 被 CORS 擋住
4. token refresh 與登入流程打到錯誤主機

## GitHub Actions 設定表（摘要）

如果你要直接對照 GitHub Settings 頁面逐筆輸入，可以用這個摘要表：

| 類型     | 名稱                           | 建議值                    | 必填 | 用途                                             |
| -------- | ------------------------------ | ------------------------- | ---- | ------------------------------------------------ |
| Secret   | `AZURE_WEBAPP_PUBLISH_PROFILE` | Azure publish profile XML | 是   | 讓 `azure/webapps-deploy` 可以存取 Azure Web App |
| Variable | `AZURE_DEPLOY_ENABLED`         | `true`                    | 是   | 啟用 `main` 上的 Azure deploy workflow           |
| Variable | `AZURE_WEBAPP_NAME`            | `attendance-api-prod`     | 是   | 指定部署目標 Web App 名稱                        |

如果未來你想把部分 env 從 Azure 改成 GitHub Actions 注入，也可以另外建立 repo secrets，但目前這個專案建議正式執行參數仍由 Azure App Settings 管理。

## 切換完成後的驗證清單

至少確認：

1. `/api/v1/health` 正常
2. admin 登入正常
3. token refresh 正常
4. 請假 preview / submit 正常
5. 補卡、加班、報表 API 正常
6. LINE login callback 正常
7. 沒有明顯 5xx 或 CORS 錯誤

若要按切站當天的完整順序執行，請搭配 [../../docs/reference/azure-cutover-checklist.md](../../docs/reference/azure-cutover-checklist.md)。

## 回滾方式

若第一次 Azure 切換後有問題，最安全的回滾方式是：

1. 先把 admin 的 `VITE_API_BASE_URL` 指回舊的 Render API
2. 若已切正式 DNS，先把 `api.example.com` 指回舊站
3. LINE callback 若已改到 Azure，也一起改回舊網址
4. Azure App Service 先保留，不要立刻刪掉

這樣能快速恢復正式服務，同時保留 Azure 端除錯與補設定的空間。
