# Admin Azure 部署實作手冊

本文件是 `attendance-admin` 部署到 Azure Static Web Apps 的實際操作版手冊。

若你還在看方案評估、成本或架構取捨，先看 [AZURE-DEPLOYMENT.md](./AZURE-DEPLOYMENT.md)。

## 適用範圍

這份手冊假設你要：

1. 把 `admin` 從 Render Static Site 改到 Azure Static Web Apps
2. 正式部署來源仍然是 GitHub `main`
3. 前端建置仍使用目前 repo 內的 `npm run build`
4. 前端 API base URL 指向 Azure 版 API

## 先決條件

開始前先確認：

1. 你有 Azure 訂閱可建立 Static Web App
2. 你有 GitHub repo 的 admin 權限
3. 你知道正式 API 網址，例如 `https://api.example.com/api/v1`
4. 本地已能通過 `npm run build`
5. 若要切正式網址，你有 DNS 管理權限

## 實作原則

這個專案是 Vite 靜態站，`VITE_API_BASE_URL` 是**建置時**注入，不是部署後在 Azure Portal 改一下就會生效。

所以這份流程的重點是：

1. Azure 負責站台與 HTTPS
2. GitHub Actions 負責 build
3. `VITE_API_BASE_URL` 放在 GitHub Actions variables 或 secrets

repo 內也已提供對應 workflow：`.github/workflows/deploy-azure-static-web-app.yml`。

## Step 0：確認 SPA fallback 設定存在

本 repo 已補上 `admin/public/staticwebapp.config.json`，避免 React Router 深層路由重新整理時出現 404。

目前內容如下：

```json
{
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.css", "/*.js", "/*.png", "/*.jpg", "/*.svg"]
  }
}
```

若你後續有改動靜態資源路徑或 routing 規則，記得同步更新這個檔案，首次 smoke test 也務必手動驗證深層路由重新整理。

## Step 1：在 Azure 建立 Resource Group

Azure Portal 路徑：

1. `Resource groups`
2. `Create`

建議填法：

- Resource group：`rg-attendance-prod`
- Region：選離使用者近且你的訂閱可用的區域

這一步只是在建立資源容器，admin 與 api 可以共用同一個 Resource Group。

## Step 2：建立 Static Web App

Azure Portal 路徑：

1. 搜尋 `Static Web Apps`
2. `Create`

### Basics

建議填法：

- Subscription：你的正式訂閱
- Resource Group：`rg-attendance-prod`
- Name：`attendance-admin-prod`
- Plan type：
  - 先求穩定與低成本：`Free`
  - 若未來需要更多企業功能：`Standard`
- Region：選離使用者近的可用區域

### Deployment details

建議填法：

- Source：`GitHub`
- Organization：你的 GitHub org / 帳號
- Repository：`attendance-admin` 或對應正式 repo
- Branch：`main`

### Build details

建議填法：

- Build Presets：`Custom`
- App location：`/`
- Api location：留空
- Output location：`dist`

建立完成後，Azure 可能會嘗試在 GitHub repo 再建立一份 workflow。這個 repo 已經有手寫版 workflow，因此建議以 repo 內既有的 `.github/workflows/deploy-azure-static-web-app.yml` 為準；若 Azure 額外產生第二份 workflow，保留一份即可，避免重複部署。

## Step 3：確認 GitHub workflow 已建立

本 repo 已經提供 workflow，建立 Static Web App 後，到 GitHub repo 檢查：

1. `Actions` 頁面是否出現 Azure Static Web Apps workflow
2. repo 內的 `.github/workflows/deploy-azure-static-web-app.yml` 是否仍為主要部署檔

若 Azure 額外建立了另一份 workflow，建議處理方式是：

1. 保留 repo 內的 `deploy-azure-static-web-app.yml`
2. 把 deployment token 放到固定名稱 secret：`AZURE_STATIC_WEB_APPS_API_TOKEN`
3. 將 Azure 自動產生但未使用的 workflow 刪除或停用

若 Azure 建立或授權流程異常，常見原因是：

1. GitHub 授權不足
2. repo 選錯
3. 建立過程中沒有成功授權 Azure 存取 GitHub

這種情況下，先重新做 Azure 與 GitHub 的授權，再回來重建或手動建立 workflow。

## Step 4：設定 GitHub Actions variables

因為 `VITE_API_BASE_URL` 是 build-time 變數，所以建議放在 GitHub Actions 的 repository variables。

GitHub 路徑：

1. `Settings`
2. `Secrets and variables`
3. `Actions`
4. `Variables`
5. `New repository variable`

可直接照下表建立：

| 類型     | 名稱                   | 建議值                           | 必填 | 用途                                                              |
| -------- | ---------------------- | -------------------------------- | ---- | ----------------------------------------------------------------- |
| Variable | `AZURE_DEPLOY_ENABLED` | `true`                           | 是   | 控制 `main` push / 手動執行時是否真的啟動 Azure deploy workflow   |
| Variable | `VITE_API_BASE_URL`    | `https://api.example.com/api/v1` | 是   | Vite build-time API base URL，必須包含 `/api/v1` 且不要有尾端 `/` |

`VITE_API_BASE_URL` 通常不屬於敏感資訊，所以用 variable 即可；若你公司內部政策要求，也可以改用 secret，但要同步修改 workflow。

## Step 5：確認 repo 內 workflow

本 repo 已經提供 `.github/workflows/deploy-azure-static-web-app.yml`，預設會在 `main` branch push 與 `workflow_dispatch` 時觸發，但只有在 `AZURE_DEPLOY_ENABLED=true` 時才會真正執行。

如果你要檢查 workflow 是否接對設定，重點看這兩段：

```yaml
if: vars.AZURE_DEPLOY_ENABLED == 'true'
```

```yaml
env:
  VITE_API_BASE_URL: ${{ vars.VITE_API_BASE_URL }}
```

一般情況下不需要再手改 workflow，除非你之後想調整 build command、branch 策略或 token 命名。

如果 Azure Portal 額外幫你生成另一份 `azure-static-web-apps-*.yml`，建議保留 repo 內這份 `deploy-azure-static-web-app.yml` 即可，避免雙重部署。

## Step 6：確認 Azure deployment token secret

正常情況下，Azure 建立 workflow 時會一起在 GitHub repo 放入 deployment token secret。

若 Actions 顯示找不到 token secret，請到 Azure Portal：

1. 進入 `attendance-admin-prod`
2. `Manage deployment token`
3. 複製 token

接著到 GitHub：

1. `Settings`
2. `Secrets and variables`
3. `Actions`
4. `Secrets`
5. 建立 secret：`AZURE_STATIC_WEB_APPS_API_TOKEN`

名稱要與 repo 內 workflow 使用的 secret 完全一致。

可直接照下表建立：

| 類型   | 名稱                              | 建議值                                  | 必填 | 用途                                               |
| ------ | --------------------------------- | --------------------------------------- | ---- | -------------------------------------------------- |
| Secret | `AZURE_STATIC_WEB_APPS_API_TOKEN` | 從 Azure `Manage deployment token` 取得 | 是   | 讓 GitHub Actions 可以部署到 Azure Static Web Apps |

## Step 7：手動觸發第一次部署

建議第一次先用最小改動觸發部署，例如：

1. 確認 workflow、`AZURE_DEPLOY_ENABLED` 與 `VITE_API_BASE_URL` 都已設定
2. 推一個小變更到 `main`
3. 到 GitHub Actions 觀察 build 與 deploy

成功後你會拿到 Azure 預設網域，例如：

- `https://<random-name>.azurestaticapps.net`

## Step 8：做 smoke test

第一次部署完成後，至少檢查：

1. 登入頁能正常開啟
2. LINE 登入按鈕不會因 `VITE_API_BASE_URL` 缺失而報錯
3. API 請求有正確打到 Azure API 網址
4. `/my/leave-requests`、`/records` 這類深層路由重新整理不會 404
5. Network 面板中沒有明顯的 CORS 錯誤

## Step 9：設定自訂網域

Azure Portal 路徑：

1. 進入 `attendance-admin-prod`
2. `Custom domains`
3. `Add`

建議正式使用：

- `admin.example.com`

照 Azure 指示設定 DNS 驗證後，等待憑證生效。

## Step 10：切正式流量前同步 API 設定

admin 網址切到 Azure 後，API 至少要同步更新：

1. `CORS_ORIGINS`
2. `FRONTEND_URL`

若 API 還維持舊的 Render admin 網址，常見結果會是登入流程或 API 呼叫被擋住。

## GitHub Actions 設定表（摘要）

如果你要直接對照 GitHub Settings 頁面逐筆輸入，可以用這個摘要表：

| 類型     | 名稱                              | 建議值                           | 必填 | 用途                                                             |
| -------- | --------------------------------- | -------------------------------- | ---- | ---------------------------------------------------------------- |
| Variable | `AZURE_DEPLOY_ENABLED`            | `true`                           | 是   | 啟用 `main` 上的 Azure deploy workflow                           |
| Variable | `VITE_API_BASE_URL`               | `https://api.example.com/api/v1` | 是   | 指定 Vite build-time API base URL                                |
| Secret   | `AZURE_STATIC_WEB_APPS_API_TOKEN` | Azure deployment token           | 是   | 讓 `Azure/static-web-apps-deploy` 可以存取 Azure Static Web Apps |

## 切換完成後的驗證清單

1. 開站正常
2. 登入正常
3. 請假表單 preview / submit 正常
4. 報表頁查詢正常
5. 重新整理深層路由正常
6. API 沒有 CORS 錯誤

若要按切站當天的完整順序執行，請搭配 [../../docs/reference/azure-cutover-checklist.md](../../docs/reference/azure-cutover-checklist.md)。

## 回滾方式

若第一次 Azure 切換後有問題，最安全的回滾方式是：

1. 先把 DNS 指回舊的 Render admin 網址
2. 把 API 的 `CORS_ORIGINS` / `FRONTEND_URL` 改回原設定
3. 在 Azure 站台保留現況繼續修，不要直接刪資源

這樣可以保留 Azure 端除錯空間，同時快速恢復正式使用。
