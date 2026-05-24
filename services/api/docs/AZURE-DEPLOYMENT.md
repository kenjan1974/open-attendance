# API Azure 部署方案

本文件描述 `attendance-api` 從 Render Web Service 切換到 Azure 的建議部署方案。

若你要直接照 Azure Portal / GitHub 操作，請改看 [AZURE-DEPLOYMENT-OPERATIONS.md](./AZURE-DEPLOYMENT-OPERATIONS.md)。

## 結論先行

對目前這個專案，後端 API 最建議的 Azure 方案是：

- **Azure App Service (Linux)**
- **Basic B1** 起步
- Node runtime 直接部署 NestJS build 成品
- 資料庫、Supabase storage、LINE / Firebase 等外部服務維持現狀

這個方案比 AKS、Functions 或自架 VM 更適合你目前的情境，因為：

- 你要解的是 Render 免費方案的休眠，不是要做超高併發平台
- 10 幾位員工的差勤系統，單台 App Service 就很夠用
- 維運成本比 Container Apps / AKS 更低
- 自訂網域、HTTPS、環境變數、健康檢查與 GitHub 部署流程都成熟

## 建議架構

```text
push dev
  -> GitHub CI / promote
  -> merge 到 main
  -> Azure Web App 從 main 或 GitHub Action 自動部署

Azure App Service (attendance-api)
  -> NestJS / Node 20
  -> /api/v1/health 作為 health check
  -> 連 Supabase PostgreSQL / Storage
  -> 對 admin/app 提供 HTTPS API
```

## 建議 Azure 資源

最小可行組合：

1. `Resource Group`
   - 例如：`rg-attendance-prod`
2. `App Service Plan`
   - 建議：Linux `Basic B1`
3. `Web App`
   - 例如：`attendance-api-prod`
4. `Application Insights`
   - 建議開啟，但要設定 daily cap
5. `Custom Domain`（正式環境建議）
   - 例如：`api.example.com`

目前**不建議**一開始就加：

- AKS
- Azure Container Registry
- Azure Database for PostgreSQL
- Key Vault 強制整合

這些都不是不能做，而是對目前 10 幾人內部系統來說，會先增加維運複雜度。

## 為什麼選 App Service 而不是其他 Azure 方案

### 不建議現在就上 AKS

- 維運成本太高
- 目前系統規模不需要 Kubernetes
- 你真正想解的是不要休眠，不是要做多區高可用叢集

### 暫不優先選 Azure Functions

- NestJS API 不是天然的 Functions 型態
- 要拆適配層，遷移成本高
- 冷啟動、路由與中介軟體整合會更麻煩

### 暫不優先選 Container Apps

- 技術上可以做，而且成本也可能漂亮
- 但你現階段更需要的是「穩定、低維運、容易交接」
- App Service 對傳統 Node API 的操作負擔更低

## 建議規格

### 起步規格

建議先用：

- App Service Plan：`Basic B1`
- Instance：`1`
- OS：`Linux`
- Runtime：`Node 24`

對目前使用量，這通常已經足夠。若未來觀察到以下情況，再升級：

- CPU 長時間接近 70% 以上
- 記憶體常態偏高
- 批次通知 / 報表匯出明顯拖慢 API
- 同時在線人數提升到目前的數倍

### 升級路徑

1. 先升到較高階的 App Service Plan
2. 再視情況加第二個 instance
3. 真的有更多背景工作與高峰負載，再評估 Container Apps 或其他架構

## 部署方式建議

建議保留你目前的 GitHub release flow：

```text
dev -> CI -> promote -> main -> Azure deploy
```

也就是：

- 日常只維護 `dev`
- `main` 仍然是正式部署來源
- Azure 在 `main` 有更新時才部署

這樣可以保留：

- 既有 PR 歷史
- branch protection
- rollback 清晰度

## App Service 設定建議

### 基本設定

- Publish：`Code`
- Runtime stack：`Node 24`
- OS：`Linux`
- Region：選離你使用者近且成本穩定的區域即可

> 監控補充：Linux Web App 在建立畫面上不一定能直接勾選 `Enable Application Insights`，通常做法是先建立 Web App，再到 Web App 的 `Monitoring > Application Insights` 內啟用。

### 啟動設定

建議：

- Startup Command：`npm run start:prod`

### 建置流程

若使用 Azure Deployment Center / GitHub Action 自動部署，建議部署流程要能做到：

```bash
npm ci --include=dev
npm run build
```

原因是 NestJS build 需要 devDependencies；若只在 production mode 安裝依賴，會出現建置失敗。

### 健康檢查

建議 Health Check Path 設為：

- `/api/v1/health`

## 必要環境變數

至少確認以下設定存在：

- `NODE_ENV=production`
- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_REFRESH_SECRET`
- `ENCRYPTION_KEY`
- `CORS_ORIGINS=https://你的-admin-domain`

若有啟用外部功能，也要補齊：

- `LINE_CHANNEL_ID`
- `LINE_CHANNEL_SECRET`
- `LINE_CALLBACK_URL`
- `LINE_MESSAGING_CHANNEL_ACCESS_TOKEN`
- `LINE_MESSAGING_CHANNEL_SECRET`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_PRIVATE_KEY`
- `FIREBASE_PRIVATE_KEY_BASE64`（選填；Azure App Settings 建議用 base64 PEM 避免換行跑版）
- `FIREBASE_CLIENT_EMAIL`
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

## 與目前架構相容的重點

這個方案的關鍵是：**先只搬 compute，不搬 database**。

也就是說：

- API 主機改到 Azure
- PostgreSQL 仍用現有 Supabase
- Storage 仍用現有 Supabase

這樣做的好處是：

- 遷移風險最小
- 成本最容易控制
- 不需要一次重做 DB backup / restore / migration 流程

## 網域與 TLS 建議

正式環境建議：

- admin：`admin.example.com`
- api：`api.example.com`

好處：

- 前後端網址好管理
- CORS 白名單更單純
- LINE callback 與前端 redirect 容易對齊
- Azure Managed Certificate 可直接使用

## 監控與告警

建議至少加：

1. `Application Insights`
   - 看 5xx、response time、exception
2. `Daily cap`
   - 避免 log 成本意外膨脹
3. `Health Check`
   - 偵測 instance 是否失效
4. `基本告警`
   - 5xx 達門檻
   - response time 異常
   - CPU / memory 長時間偏高

## 建議遷移步驟

1. 在 Azure 建立 App Service Plan 與 Web App
2. 先用 Azure 預設網域部署 API
3. 設定全部必要環境變數
4. 驗證 `/api/v1/health`
5. 用 admin 測試登入、請假、補卡、報表等核心流程
6. 確認 CORS 與 LINE callback 正常
7. 再綁定正式自訂網域
8. 等 Azure API 穩定後，再把 admin 的 `VITE_API_BASE_URL` 切到 Azure API 網址
9. 最後才退役 Render API

## 成本估算

以目前規模來看，只要**不把 PostgreSQL 一起搬進 Azure**，`NT$4700 / 月` 很夠。

粗估成本結構：

- Admin：Azure Static Web Apps 幾乎可忽略，通常只佔很小比例
- API：App Service B1 是主要成本
- 監控：Application Insights 視日誌量增加，但可用 daily cap 控制
- 頻寬：10 幾位內部使用者通常不高

實務上，這種規模常見會落在：

- 約 `NT$1,000 ~ NT$2,500 / 月` 左右的區間內

即使你保守一點把 log、少量成長空間與偶發部署成本算進去，距離 `NT$4700` 仍有明顯緩衝。

### 什麼情況下會開始逼近預算

以下情況才比較容易往上吃成本：

1. 你把 PostgreSQL 改成 Azure Database for PostgreSQL
2. App Service 升到更高階，或直接開多 instance
3. Application Insights 沒設 cap，log 量放太大
4. 後續又再加 Azure Redis、Key Vault、Front Door、WAF 等周邊服務

如果目前只是要解決 Render 免費休眠，且 DB 仍留在 Supabase，預算是夠的。

## 推薦結論

對你現在的系統，最務實的 Azure 組合是：

1. **admin -> Azure Static Web Apps**
2. **api -> Azure App Service Linux B1**
3. **database / storage 維持 Supabase**

這樣可以：

- 解掉 Render 免費休眠
- 維持既有 GitHub release flow
- 把每月成本控制在可預期範圍內
- 保留未來再往更高階 Azure 架構升級的空間
