# Admin Azure 部署方案

本文件描述 `attendance-admin` 從 Render Static Site 切換到 Azure 的建議部署方案。

若你要直接照 Azure Portal / GitHub 操作，請改看 [AZURE-DEPLOYMENT-OPERATIONS.md](./AZURE-DEPLOYMENT-OPERATIONS.md)。

## 結論先行

對目前這個專案，管理後台最適合的 Azure 方案是：

- **Azure Static Web Apps** 作為前端託管
- 佈署來源維持 **GitHub `main` 分支**
- 正式網址可綁自訂網域與 HTTPS
- API 仍連到既有 `attendance-api`，只是把 API 主機改成 Azure 版網址

這個方案比把 React 前端放到 Azure App Service 更適合，原因是：

- 後台本質上是靜態網站，沒有必要為它單獨保留一台長駐 Node server
- Azure Static Web Apps 會直接處理靜態檔、CDN、HTTPS 與 SPA 路由
- 維運成本最低，對單人維護最友善
- 不會遇到 Render 免費方案閒置休眠的問題

## 建議架構

```text
push dev
  -> GitHub CI / promote
  -> merge 到 main
  -> Azure Static Web Apps 從 main 自動部署
  -> 使用自訂網域提供 admin 站台

admin (Azure Static Web Apps)
  -> VITE_API_BASE_URL 指向 api Azure 網址
  -> 使用 HTTPS 存取 API
```

## 建議 Azure 資源

最小可行組合：

1. `Resource Group`
   - 例如：`rg-attendance-prod`
2. `Azure Static Web App`
   - 例如：`attendance-admin-prod`
3. `Custom Domain`（選配，但正式環境建議）
   - 例如：`admin.example.com`
4. `Application Insights`（選配）
   - 管理後台若只要看基本錯誤，可先不開；若想追 JS runtime error 再補

## 建議方案細節

### 方案選型

建議優先順序：

1. **Static Web Apps Free**
   - 若目前僅 10 幾位內部員工使用，通常已足夠
   - 適合先把 Render 休眠問題解掉
2. **Static Web Apps Standard**
   - 若之後要更穩定的企業功能、較完整權限隔離或 staging 環境，再升級

對這個 admin 專案來說，流量通常很低，前端成本幾乎可以忽略；真正會吃資源的是 API 與日誌，不是這個靜態站。

## Azure 入口設定建議

建立 Azure Static Web App 時，建議如下：

- Deployment source：GitHub
- Organization / Repository：`attendance-admin`
- Branch：`main`
- Build preset：`Custom`
- App location：`/`
- Api location：留空
- Output location：`dist`

## GitHub / Azure 自動化流程

建議維持現在的 GitHub 發版節奏：

```text
dev -> CI -> promote -> main -> Azure deploy
```

也就是說：

- 你仍然只在 `dev` 開發
- 既有 GitHub CI / promote 流程維持不變
- Azure 只負責監看 `main` 並部署前端站台

這樣的好處是：

- Render 與 Azure 都能共用同一套 release flow
- 如果未來要 rollback，只要回滾 `main` 就好
- 不需要額外再發明一條 Azure 專用發版流程

## 必要環境變數

至少要設定：

- `VITE_API_BASE_URL=https://你的-api-azure-domain/api/v1`

注意：

- 值要包含 `/api/v1`
- 不要在字尾加 `/`

若之後前端還有其他 Azure 專用設定，再逐步補；目前最重要的只有 API base URL。

## SPA 路由注意事項

本專案使用 React Router，切到 Azure Static Web Apps 後，需要保留 SPA fallback 設定，避免直接重整深層路由出現 404。

目前 repo 已補上 `public/staticwebapp.config.json`，內容如下：

```json
{
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.css", "/*.js", "/*.png", "/*.jpg", "/*.svg"]
  }
}
```

這不是切 Azure 的唯一條件，但若缺少這個設定，像 `/auth/callback`、`/my/leave-requests` 這類深層路由在重新整理時很可能失敗。

## 網域與 HTTPS

正式環境建議：

- Azure Static Web Apps 綁定自訂網域
- API 也綁定自訂網域
- admin 與 api 使用同一個主網域下的不同子網域

例如：

- `admin.example.com`
- `api.example.com`

這樣好處是：

- CORS 與 cookie / redirect 行為比較可控
- LINE login / callback 類設定比較一致
- 後續若要加 WAF 或 Front Door，整體也比較好收斂

## 切換時需要同步調整的地方

若 admin 改用 Azure，至少要同步檢查 API 端以下設定：

- `CORS_ORIGINS`
- `FRONTEND_URL`

若 admin 網址改了，但 API 仍保留舊的 Render admin 網址，常見結果會是：

- CORS 被擋下
- LINE / OAuth 流程重導回錯誤網址
- 前端能開站但無法成功登入或呼叫 API

## 建議遷移步驟

1. 先在 Azure 建立 `attendance-admin` 的 Static Web App
2. 先用 Azure 提供的預設網域完成首次部署
3. 把 `VITE_API_BASE_URL` 指到現有 API 網址，做 smoke test
4. 確認登入、請假頁、報表頁、LINE callback 路由都正常
5. 再綁定正式自訂網域
6. 等正式網址驗證完成後，再把 Render 網址退役或保留備援

## 成本估算

對 10 幾位員工使用的差勤管理系統，admin 這一層通常不是成本瓶頸。

粗估如下：

- Static Web Apps Free：接近 `NT$0`
- Static Web Apps Standard：通常只是低百元到數百元台幣級別

所以你的 Azure 預算是否夠用，關鍵不在 admin，而在 API 主機與日誌量。

## 推薦結論

如果你要先解決 Render 免費休眠，又不想一次改太多：

1. admin 先改到 **Azure Static Web Apps**
2. 先使用預設網域驗證功能
3. 功能穩定後再補自訂網域與正式 DNS 切換

這會是目前最便宜、最簡單、也最符合此專案型態的 Azure 方案。
