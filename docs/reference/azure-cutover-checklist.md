# Azure 切站當天檢查清單

本清單適用於以下切換情境：

1. `admin` 從 Render Static Site 切到 Azure Static Web Apps
2. `api` 從 Render Web Service 切到 Azure App Service
3. PostgreSQL / Storage 仍維持 Supabase

這份文件只處理「切站當天」的執行順序，不重複說明 Azure Portal 建立流程。實作步驟請搭配以下文件：

1. [../../admin/docs/AZURE-DEPLOYMENT-OPERATIONS.md](../../admin/docs/AZURE-DEPLOYMENT-OPERATIONS.md)
2. [../../api/docs/AZURE-DEPLOYMENT-OPERATIONS.md](../../api/docs/AZURE-DEPLOYMENT-OPERATIONS.md)

## T-3 到 T-1：切站前準備

切站前一天至少確認：

1. Azure Static Web App 已建立完成
2. Azure Web App 已建立完成
3. admin repo 的 GitHub variables / secrets 已設定完成
4. api repo 的 GitHub variables / secrets 已設定完成
5. Azure Web App 的 App Settings 已補齊正式 env
6. Azure Web App `https://your-api-app.azurewebsites.net/api/v1/health` 回傳正常
7. Azure admin 預設網址可正常登入與呼叫 Azure API
8. LINE callback 已準備好可切換到 Azure API 網址
9. DNS 管理權限與變更窗口已確認
10. 已保留 Render 舊站作為回滾備援

## 切站前 30 分鐘

操作前最後確認：

1. 目前 `dev -> main` promote 流程沒有卡住中的 PR
2. `main` 已經是要上線的最後版本
3. admin `Admin Azure Deploy` workflow 最近一次執行成功
4. api `API Azure Deploy` workflow 最近一次執行成功
5. admin Azure 站台指向的 `VITE_API_BASE_URL` 是正式 Azure API 網址
6. api Azure 站台 `/api/v1/health` 仍正常
7. 已通知內部使用者切站窗口時間

## 切站順序

建議順序固定為：

1. 先切 `api`
2. 再切 `admin`
3. 最後驗證 LINE login / token refresh / 表單送單

原因是 admin 最終仍依賴 API；若先切 admin，前端可能先打到尚未完成設定的 API。

## Step 1：確認 Azure API 最終狀態

切換 DNS 或正式對外網址前，先確認：

1. `https://<azure-api>/api/v1/health` 正常
2. Azure App Service 的 `CORS_ORIGINS` 已包含正式 admin 網址
3. `FRONTEND_URL` 已改成正式 admin 網址
4. `LINE_CALLBACK_URL` 已改成正式 Azure API 網址
5. Application Insights 沒有明顯 5xx 異常

## Step 2：切 API 正式網址

若你使用自訂網域，例如 `api.example.com`：

1. 更新 DNS 指向 Azure App Service
2. 等待 DNS 生效
3. 重新測試 `https://api.example.com/api/v1/health`

若切完 health check 還不穩，不要繼續切 admin。

## Step 3：驗證 API 核心流程

以 admin 或 curl 驗證：

1. 登入 API 正常
2. refresh token 正常
3. 請假 preview 正常
4. 請假送單正常
5. 補卡送單正常
6. 報表查詢正常

若這一步不穩，先回頭修 API，不要繼續切前端。

## Step 4：切 admin 正式網址

若你使用自訂網域，例如 `admin.example.com`：

1. 更新 DNS 指向 Azure Static Web Apps
2. 等待 DNS 生效
3. 打開正式網址檢查首頁與登入頁

## Step 5：驗證 admin 前端流程

至少確認：

1. 首頁可正常開啟
2. 登入流程正常
3. LINE login 導向正常
4. 重新整理深層路由不會 404
5. Network 面板沒有 CORS 或 401 refresh 異常
6. 請假 preview / submit 正常
7. 報表與簽核頁可正常載入

## Step 6：切換 LINE 與外部整合

若正式環境有 LINE Login / Messaging API：

1. 確認 LINE Login callback 改成 Azure API 網址
2. 實測 LINE login 一次
3. 確認 redirect 回 admin 正式網址

若這一步漏掉，通常登入會卡在舊站或 callback mismatch。

## Step 7：切站後 30 分鐘觀察

切站完成後，至少觀察：

1. Azure App Service CPU / memory 沒有異常飆高
2. Application Insights 沒有大量 4xx / 5xx
3. admin 前端沒有大量 failed requests
4. 內部使用者至少完成一輪登入、查詢、送單

## Step 8：切站後收尾

確認站況穩定後再做：

1. 把 Render 站台標記成備援
2. 記錄正式 Azure 網址、DNS 變更時間、切站人員
3. 把切站結果補回專案文件或操作紀錄

## 回滾條件

符合任一條件就啟動回滾：

1. API health check 持續不穩
2. login / refresh token 失敗
3. CORS 問題在短時間內無法排除
4. LINE callback 無法正常完成
5. 主要送單流程失敗

## 回滾順序

1. 先把 `admin.example.com` 指回舊的 Render admin
2. 再把 `api.example.com` 指回舊的 Render API
3. 把 `FRONTEND_URL`、`CORS_ORIGINS`、`LINE_CALLBACK_URL` 改回舊正式值
4. 重新驗證登入、refresh token、請假送單

重點是：**回滾時也維持先前端、後 API 的使用者入口恢復順序，但實際修復仍先確認 API 可用。**
