# GitHub Settings 實際填寫清單（Azure）

這份文件是最短版填寫表，適合開著 GitHub `Settings -> Secrets and variables -> Actions` 頁面時直接照著輸入。

詳細背景與部署流程請看：

1. [../../admin/docs/AZURE-DEPLOYMENT-OPERATIONS.md](../../admin/docs/AZURE-DEPLOYMENT-OPERATIONS.md)
2. [../../api/docs/AZURE-DEPLOYMENT-OPERATIONS.md](../../api/docs/AZURE-DEPLOYMENT-OPERATIONS.md)

## Admin Repo

GitHub 路徑：

1. `Settings`
2. `Secrets and variables`
3. `Actions`

### Variables

| 名稱                   | 值                               | 備註                                       |
| ---------------------- | -------------------------------- | ------------------------------------------ |
| `AZURE_DEPLOY_ENABLED` | `true`                           | 啟用 Azure Static Web Apps deploy workflow |
| `VITE_API_BASE_URL`    | `https://api.example.com/api/v1` | 要包含 `/api/v1`，不要有尾端 `/`           |

### Secrets

| 名稱                              | 值                     | 備註                                                      |
| --------------------------------- | ---------------------- | --------------------------------------------------------- |
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | Azure deployment token | 從 Azure Static Web App 的 `Manage deployment token` 複製 |

## API Repo

GitHub 路徑：

1. `Settings`
2. `Secrets and variables`
3. `Actions`

### Variables

| 名稱                   | 值                    | 備註                                   |
| ---------------------- | --------------------- | -------------------------------------- |
| `AZURE_DEPLOY_ENABLED` | `true`                | 啟用 Azure App Service deploy workflow |
| `AZURE_WEBAPP_NAME`    | `attendance-api-prod` | 必須與 Azure App Service 名稱完全一致  |

### Secrets

| 名稱                           | 值                       | 備註                                                     |
| ------------------------------ | ------------------------ | -------------------------------------------------------- |
| `AZURE_WEBAPP_PUBLISH_PROFILE` | publish profile XML 全文 | 從 Azure Web App 的 `Get publish profile` 下載後整份貼上 |

## 最後檢查

填完後，至少確認：

1. `admin` repo 有 `AZURE_DEPLOY_ENABLED`、`VITE_API_BASE_URL`、`AZURE_STATIC_WEB_APPS_API_TOKEN`
2. `api` repo 有 `AZURE_DEPLOY_ENABLED`、`AZURE_WEBAPP_NAME`、`AZURE_WEBAPP_PUBLISH_PROFILE`
3. 兩個 repo 的 Azure deploy workflow 都是監看 `main` branch，而不是 `dev`
